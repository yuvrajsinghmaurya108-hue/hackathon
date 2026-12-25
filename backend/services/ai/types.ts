import type { TestResult } from '../../../shared/types.ts';
import type { PageData } from '../explorer.ts';
import type { RawScenario } from '../scenarios.ts';

export interface PlanInput {
  url: string;
  objective: string;
  pages: PageData[];
}

export interface ReviewInput {
  objective: string;
  failures: TestResult[];
  runDir: string;
}

export interface Suggestion {
  id: string;
  suggestion: string;
}

/** To add another AI provider, implement this and choose it in index.ts. */
export interface AiProvider {
  generateScenarios(input: PlanInput): Promise<RawScenario[]>;
  suggestFixes(input: ReviewInput): Promise<Suggestion[]>;
}
