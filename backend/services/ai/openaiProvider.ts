import { readFile } from 'node:fs/promises';
import path from 'node:path';
import OpenAI from 'openai';
import type { ResponseInputContent } from 'openai/resources/responses/responses';
import { zodTextFormat } from 'openai/helpers/zod';
import type { z } from 'zod';
import { config } from '../../config.ts';
import type { ScenarioDraft } from '../../types.ts';
import { planSchema } from '../scenarios.ts';
import { PLANNER, REVIEWER, planRequest, suggestionSchema } from './prompts.ts';
import type { PlanInput, ReviewInput, Suggestion } from './provider.ts';

let client: OpenAI | undefined;
const getClient = () => (client ??= new OpenAI({ apiKey: config.openaiKey, timeout: 90_000, maxRetries: 1 }));

async function ask<T>(
  instructions: string,
  content: ResponseInputContent[],
  schema: z.ZodType<T>,
  name: string,
): Promise<T> {
  const response = await getClient().responses.parse({
    model: config.openaiModel,
    instructions,
    input: [{ role: 'user', content }],
    text: { format: zodTextFormat(schema, name) },
    store: false,
  });
  if (!response.output_parsed) throw new Error('The AI returned no usable answer');
  return response.output_parsed;
}

export async function generateScenarios(input: PlanInput): Promise<ScenarioDraft[]> {
  const { scenarios } = await ask(PLANNER, [{ type: 'input_text', text: planRequest(input) }], planSchema, 'test_plan');
  return scenarios;
}

export async function suggestFixes({ objective, failures, runDir }: ReviewInput): Promise<Suggestion[]> {
  const content: ResponseInputContent[] = [{ type: 'input_text', text: `Objective: ${objective}` }];
  for (const { id, name, status, expectedResult, error, steps, consoleErrors, screenshot } of failures) {
    content.push({
      type: 'input_text',
      text: JSON.stringify({ id, name, status, expectedResult, error, steps, consoleErrors }),
    });
    if (screenshot) {
      const data = await readFile(path.join(runDir, screenshot), 'base64');
      content.push({ type: 'input_image', image_url: `data:image/png;base64,${data}`, detail: 'auto' });
    }
  }
  return (await ask(REVIEWER, content, suggestionSchema, 'fix_suggestions')).suggestions;
}
