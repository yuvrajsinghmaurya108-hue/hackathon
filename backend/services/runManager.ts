import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Run, StartRunRequest } from '../../shared/types.ts';
import { config } from '../config.ts';
import type { Run, StartRunInput } from '../types.ts';
import { generateScenarios, suggestFixes } from './ai/index.ts';
import { withBrowser } from './browser.ts';
import { errorMessage } from './errors.ts';
import { exploreSite } from './explorer.ts';
import { runScenario } from './runner.ts';
import { prepareScenarios } from './scenarios.ts';
import { UserError, parseApprovedUrl, resolvePublicHost } from './urlPolicy.ts';

const runs = new Map<string, Run>();
let activeRun: Run | null = null;

export const getRun = (id: string): Run | undefined => runs.get(id);

export async function startRun({ url: input, objective }: StartRunInput): Promise<Run> {
  const url = parseApprovedUrl(input);
  await resolvePublicHost(url.hostname);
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
  runs.set(run.id, run);
  activeRun = run;
  execute(run, url).finally(() => { activeRun = null; });
  return run;
}

async function execute(run: Run, url: URL): Promise<void> {
  const runDir = path.join(config.runsDir, run.id);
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
    run.status = 'completed';
    log('Finished');
  } catch (error) {
    if (!(error instanceof UserError)) console.error(error);
    run.status = 'error';
    run.error = error instanceof UserError ? error.message : 'The run stopped unexpectedly. See the backend log.';
    log(run.error);
  }

  run.stage = 'done';
  run.finishedAt = new Date().toISOString();
  await writeFile(path.join(runDir, 'report.json'), JSON.stringify(run, null, 2)).catch((error) =>
    console.error('Could not save the report:', errorMessage(error)),
  );
}
