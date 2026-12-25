import type { ScenarioDraft, TestResult } from '../../types.ts';
import type { ExploredPage } from '../explorer.ts';

export interface PlanInput {
  url: string;
  objective: string;
  pages: ExploredPage[];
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

/** What every AI provider must export. */
export interface AiProvider {
  generateScenarios(input: PlanInput): Promise<ScenarioDraft[]>;
  suggestFixes(input: ReviewInput): Promise<Suggestion[]>;
}
