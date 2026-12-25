// Types shared by the backend and the frontend. Keep this file free of imports.

export type Action =
  | 'goto' | 'click' | 'fill' | 'select' | 'press'
  | 'expectVisible' | 'expectText' | 'expectValue'
  | 'expectUrlContains' | 'expectTitleContains' | 'expectNoBrokenImages';

export interface Step {
  action: Action;
  target: string;
  value: string;
}

/** A test case as written by the AI or a template. */
export interface ScenarioDraft {
  name: string;
  description: string;
  expectedResult: string;
  steps: Step[];
}

/** A test case that passed validation and is ready to run. */
export interface Scenario extends ScenarioDraft {
  id: string;
}

export type TestStatus = 'passed' | 'failed' | 'blocked';

export interface StepResult {
  description: string;
  status: TestStatus | 'not run';
}

export interface TestResult extends Omit<Scenario, 'steps'> {
  steps: StepResult[];
  status: TestStatus;
  error: string | null;
  screenshot: string | null;
  consoleErrors: string[];
  durationMs: number;
  suggestion?: string;
}

export interface PageSummary {
  url: string;
  title: string;
  status: number | null;
  links: number;
  buttons: number;
  fields: number;
  errors: string[];
}

export type AiSource = 'gemini' | 'openai' | 'mock';
export type RunStage = 'exploring' | 'planning' | 'testing' | 'reviewing' | 'done';

export interface Run {
  id: string;
  url: string;
  objective: string;
  status: 'running' | 'completed' | 'error';
  stage: RunStage;
  startedAt: string;
  finishedAt: string | null;
  planSource: AiSource | null;
  suggestionSource: AiSource | null;
  pages: PageSummary[];
  planned: number;
  results: TestResult[];
  log: { time: string; message: string }[];
  warnings: string[];
  error: string | null;
}

export interface StartRunInput {
  url: string;
  objective: string;
  projectId?: string;
}

export interface Health {
  ok: boolean;
  aiMode: AiSource;
  allowedHosts: string[];
}

export type Role = 'ADMIN' | 'TESTER';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

export interface RunSummary {
  id: string;
  url: string;
  objective: string;
  status: Run['status'];
  startedAt: string;
  finishedAt: string | null;
  planned: number;
  passed: number;
  failed: number;
  blocked: number;
  startedBy: string | null;
  project: string | null;
}

export interface Project {
  id: string;
  name: string;
  url: string;
  description: string;
  createdAt: string;
}

export type ProjectInput = Pick<Project, 'name' | 'url' | 'description'>;

export interface UserSummary extends User {
  createdAt: string;
  runs: number;
}
