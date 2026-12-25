import { config } from '../../config.ts';
import * as gemini from './geminiProvider.ts';
import * as mock from './mockProvider.ts';
import * as openai from './openaiProvider.ts';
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
export const aiMode: AiSource = config.geminiKey ? 'gemini' : config.openaiKey ? 'openai' : 'mock';
const provider: AiProvider = { gemini, openai, mock }[aiMode];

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
      const status = (error as { status?: number }).status;
      const reason = status ? `HTTP ${status}` : 'no usable answer';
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
