import { config } from '../../config.js';
import * as mock from './mockProvider.js';
import * as openai from './openaiProvider.js';

/**
 * A provider exports two functions:
 *   generateScenarios({ url, objective, pages }) -> [scenario]
 *   suggestFixes({ objective, failures, runDir }) -> [{ id, suggestion }]
 * To add another AI provider, create a file with these and choose it here.
 */
export const aiMode = config.openaiKey ? 'openai' : 'mock';
const provider = aiMode === 'openai' ? openai : mock;

/** Calls the provider and falls back to demo mode, reporting which one answered. */
async function callWithFallback(method, input) {
  if (provider !== mock) {
    try {
      return { source: aiMode, result: await provider[method](input) };
    } catch (error) {
      console.error(`AI ${method} failed:`, error.message);
      const reason = error.status ? `HTTP ${error.status}` : error.name;
      return {
        source: 'mock',
        result: await mock[method](input),
        warning: `The AI request failed (${reason}), so built-in templates were used. See the backend log.`,
      };
    }
  }
  return { source: 'mock', result: await mock[method](input) };
}

export const generateScenarios = (input) => callWithFallback('generateScenarios', input);
export const suggestFixes = (input) => callWithFallback('suggestFixes', input);
