import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.ts';
import type { Run, RunSummary, StartRunInput, User } from '../types.ts';
import { generateScenarios, suggestFixes } from './ai/index.ts';
import { withBrowser } from './browser.ts';
import { errorMessage } from './errors.ts';
import { exploreSite } from './explorer.ts';
import { runScenario } from './runner.ts';
import { loadRun, loadSummaries, ownsProject, saveRun, summarize } from './runStore.ts';
import { prepareScenarios } from './scenarios.ts';
import { UserError, parseApprovedUrl, resolvePublicHost } from './urlPolicy.ts';

interface LiveRun {
  run: Run;
  user?: User;
  projectId?: string;
}

// Runs started since the backend was started. Finished runs are also in the database.
const runs = new Map<string, LiveRun>();
let activeRun: Run | null = null;

/** Without a user there is no database and no login, so every run is visible. */
const canSee = (user: User | undefined, ownerId?: string) => !user || user.role === 'ADMIN' || user.id === ownerId;

export async function getRun(id: string, user?: User): Promise<Run | null> {
  const live = runs.get(id);
  if (live) return canSee(user, live.user?.id) ? live.run : null;
  return user ? loadRun(id, user) : null;
}

/** Newest first. Testers see their own runs and admins see all of them. */
export async function listRuns(user?: User): Promise<RunSummary[]> {
  const saved = user ? await loadSummaries(user) : [];
  const savedIds = new Set(saved.map(({ id }) => id));
  const live = [...runs.values()]
    .filter((entry) => !savedIds.has(entry.run.id) && canSee(user, entry.user?.id))
    .map((entry) => summarize(entry.run, entry.user?.name ?? null));
  return [...live, ...saved].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function startRun({ url: input, objective, projectId }: StartRunInput, user?: User): Promise<Run> {
  const url = parseApprovedUrl(input);
  await resolvePublicHost(url.hostname);
  if (projectId && !(user && (await ownsProject(projectId, user)))) throw new UserError('This project was not found.');
  if (activeRun) throw new UserError('Another test run is in progress. Wait for it to finish.');

  const run: Run = {
    id: randomUUID(),
    url: url.href,
    objective,
    status: 'running',
    stage: 'exploring',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    planSource: null,
    suggestionSource: null,
    pages: [],
    planned: 0,
    results: [],
    log: [],
    warnings: [],
    error: null,
  };
  const oldest = runs.keys().next().value;
  if (oldest && runs.size >= 20) runs.delete(oldest);
  const live: LiveRun = { run, user, projectId };
  runs.set(run.id, live);
  activeRun = run;
  execute(live, url).finally(() => { activeRun = null; });
  return run;
}

async function execute({ run, user, projectId }: LiveRun, url: URL): Promise<void> {
  const runDir = path.join(config.runsDir, run.id);
  let status: Run['status'] = 'completed';
  const log = (message: string) => {
    run.log.push({ time: new Date().toISOString(), message });
  };

  try {
    await mkdir(runDir, { recursive: true });

    await withBrowser(async (browser) => {
      const pages = await exploreSite(browser, url, log);
      run.pages = pages.map(({ url: pageUrl, title, status, links, buttons, fields, errors }) => ({
        url: pageUrl, title, status, links: links.length, buttons: buttons.length, fields: fields.length, errors,
      }));
      log(`Found ${pages.length} page(s)`);

      run.stage = 'planning';
      log('Generating test cases');
      const plan = await generateScenarios({ url: url.href, objective: run.objective, pages });
      run.planSource = plan.source;
      if (plan.warning) run.warnings.push(plan.warning);
      const { scenarios, rejected } = prepareScenarios(plan.result, url);
      if (rejected.length) run.warnings.push(`Skipped unusable test cases: ${rejected.join('; ')}`);
      if (!scenarios.length) throw new UserError('No usable test cases were generated. Try a more specific objective.');
      run.planned = scenarios.length;

      run.stage = 'testing';
      for (const scenario of scenarios) {
        log(`Running ${scenario.id}: ${scenario.name}`);
        const result = await runScenario(browser, scenario, runDir);
        run.results.push(result);
        log(`${scenario.id} ${result.status}`);
      }
    });

    const failures = run.results.filter(({ status }) => status !== 'passed');
    if (failures.length) {
      run.stage = 'reviewing';
      log('Preparing suggestions');
      const review = await suggestFixes({ objective: run.objective, failures, runDir });
      run.suggestionSource = review.source;
      if (review.warning) run.warnings.push(review.warning);
      for (const { id, suggestion } of review.result) {
        const result = failures.find((failure) => failure.id === id);
        if (result) result.suggestion = suggestion;
      }
    }
    log('Finished');
  } catch (error) {
    if (!(error instanceof UserError)) console.error(error);
    status = 'error';
    run.error = error instanceof UserError ? error.message : 'The run stopped unexpectedly. See the backend log.';
    log(run.error);
  }

  // The status changes last, because the frontend stops asking for updates when it does.
  run.finishedAt = new Date().toISOString();
  const finished: Run = { ...run, stage: 'done', status };
  if (user) {
    await saveRun(finished, user.id, projectId).catch((error) => {
      console.error('Could not save the run:', errorMessage(error));
      run.warnings.push('This run could not be saved to the database, so it will disappear when the backend restarts.');
    });
  }
  run.stage = 'done';
  run.status = status;
  await writeFile(path.join(runDir, 'report.json'), JSON.stringify(run, null, 2)).catch((error) =>
    console.error('Could not save the report:', errorMessage(error)),
  );
}
