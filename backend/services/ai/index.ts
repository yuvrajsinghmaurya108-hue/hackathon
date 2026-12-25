import { APIError } from 'openai';
import type { AiSource } from '../../../shared/types.ts';
import { config } from '../../config.ts';
import { mockProvider } from './mockProvider.ts';
import { openaiProvider } from './openaiProvider.ts';
import type { AiProvider, PlanInput, ReviewInput } from './types.ts';
import type { AiSource } from '../../types.ts';
import { errorMessage } from '../errors.ts';
import type { AiProvider, PlanInput, ReviewInput } from './provider.ts';

interface AiAnswer<T> {
  source: AiSource;
  result: T;
  warning?: string;
}

/**
 * To add another AI provider, create a file that exports the functions in
 * AiProvider, add its name to AiSource in types.ts, and choose it here.
 */
export const aiMode: AiSource = config.openaiKey ? 'openai' : 'mock';
const provider: AiProvider = aiMode === 'openai' ? openai : mock;

/** Calls the provider and falls back to demo mode, reporting which one answered. */
async function callWithFallback<T>(
  task: string,
  call: (provider: AiProvider) => Promise<T>,
): Promise<AiAnswer<T>> {
  if (provider !== mock) {
    try {
      return { source: aiMode, result: await call(provider) };
    } catch (error) {
      console.error(`AI ${task} failed:`, errorMessage(error));
      const reason = error instanceof APIError && error.status ? `HTTP ${error.status}` : 'no usable answer';
      return {
        source: 'mock',
        result: await call(mock),
        warning: `The AI request failed (${reason}), so built-in templates were used. See the backend log.`,
      };
    }
  }
  return { source: 'mock', result: await call(mock) };
}

export const generateScenarios = (input: PlanInput) =>
  callWithFallback('test planning', (ai) => ai.generateScenarios(input));
export const suggestFixes = (input: ReviewInput) =>
  callWithFallback('failure review', (ai) => ai.suggestFixes(input));
