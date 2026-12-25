// Data sent between the backend and the frontend. Both import these types.

export type Role = 'ADMIN' | 'TESTER';
export type AiSource = 'openai' | 'mock';
export type RunStatus = 'running' | 'completed' | 'error';
export type RunStage = 'exploring' | 'planning' | 'testing' | 'reviewing' | 'done';
export type TestStatus = 'passed' | 'failed' | 'blocked';

export interface StepResult {
  description: string;
  status: TestStatus | 'not run';
}

export interface TestResult {
  id: string;
  name: string;
  description: string;
  expectedResult: string;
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

export interface LogEntry {
  time: string;
  message: string;
}

export interface Run {
  id: string;
  url: string;
  objective: string;
  status: RunStatus;
  stage: RunStage;
  startedAt: string;
  finishedAt: string | null;
  planSource: AiSource | null;
  suggestionSource: AiSource | null;
  pages: PageSummary[];
  planned: number;
  results: TestResult[];
  log: LogEntry[];
  warnings: string[];
  error: string | null;
}

export interface StartRunRequest {
  url: string;
  objective: string;
}

export interface Health {
  ok: boolean;
  aiMode: AiSource;
  allowedHosts: string[];
}

export interface ApiError {
  error: string;
}
