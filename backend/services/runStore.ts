// Saves finished runs in PostgreSQL and reads them back in the format the frontend uses.

import { config } from '../config.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import type { AiSource, PageSummary, Run, RunStage, RunSummary, StepResult, TestStatus, User } from '../types.ts';

async function database() {
  if (!config.databaseUrl) throw new Error('DATABASE_URL is not set.');
  return (await import('./db.ts')).prisma;
}

const json = (value: unknown) => value as Prisma.InputJsonValue;
const visibleTo = (user: User): Prisma.TestRunWhereInput => (user.role === 'ADMIN' ? {} : { userId: user.id });

const countStatus = (results: { status: string }[], status: TestStatus) =>
  results.filter((result) => result.status === status).length;

export function summarize(
  run: Pick<Run, 'id' | 'url' | 'objective' | 'status' | 'startedAt' | 'finishedAt' | 'planned'> & { results: { status: string }[] },
  startedBy: string | null,
  project: string | null = null,
): RunSummary {
  const { id, url, objective, status, startedAt, finishedAt, planned, results } = run;
  return {
    id, url, objective, status, startedAt, finishedAt, planned, startedBy, project,
    passed: countStatus(results, 'passed'),
    failed: countStatus(results, 'failed'),
    blocked: countStatus(results, 'blocked'),
  };
}

export async function ownsProject(id: string, user: User): Promise<boolean> {
  const prisma = await database();
  return (await prisma.project.count({ where: { id, ownerId: user.id } })) > 0;
}

export async function saveRun(run: Run, userId: string, projectId?: string): Promise<void> {
  const prisma = await database();
  const { results, pages, log, ...fields } = run;
  // The project may have been deleted while the test was running.
  const project = projectId ? await prisma.project.count({ where: { id: projectId } }) : 0;
  await prisma.testRun.create({
    data: {
      ...fields,
      pages: json(pages),
      log: json(log),
      userId,
      projectId: project ? projectId : null,
      results: { create: results.map(({ id, steps, ...result }) => ({ ...result, caseId: id, steps: json(steps) })) },
    },
  });
}

export async function loadRun(id: string, user: User): Promise<Run | null> {
  const prisma = await database();
  const row = await prisma.testRun.findFirst({
    where: { id, ...visibleTo(user) },
    include: { results: { orderBy: { caseId: 'asc' } } },
  });
  if (!row) return null;
  const { userId, projectId, results, ...run } = row;
  return {
    ...run,
    status: run.status as Run['status'],
    stage: run.stage as RunStage,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt?.toISOString() ?? null,
    planSource: run.planSource as AiSource | null,
    suggestionSource: run.suggestionSource as AiSource | null,
    pages: run.pages as unknown as PageSummary[],
    log: run.log as unknown as Run['log'],
    results: results.map(({ id: rowId, runId, caseId, steps, status, suggestion, ...result }) => ({
      ...result,
      id: caseId,
      status: status as TestStatus,
      steps: steps as unknown as StepResult[],
      suggestion: suggestion ?? undefined,
    })),
  };
}

export async function loadSummaries(user: User): Promise<RunSummary[]> {
  const prisma = await database();
  const rows = await prisma.testRun.findMany({
    where: visibleTo(user),
    orderBy: { startedAt: 'desc' },
    take: 100,
    select: {
      id: true, url: true, objective: true, status: true, startedAt: true, finishedAt: true, planned: true,
      results: { select: { status: true } },
      user: { select: { name: true } },
      project: { select: { name: true } },
    },
  });
  return rows.map(({ user: owner, project, ...row }) =>
    summarize(
      {
        ...row,
        status: row.status as Run['status'],
        startedAt: row.startedAt.toISOString(),
        finishedAt: row.finishedAt?.toISOString() ?? null,
      },
      owner?.name ?? null,
      project?.name ?? null,
    ),
  );
}
