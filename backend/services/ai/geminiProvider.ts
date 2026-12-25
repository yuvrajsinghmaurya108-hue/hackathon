import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../../config.ts';
import type { ScenarioDraft } from '../../types.ts';
import { errorMessage } from '../errors.ts';
import { planSchema } from '../scenarios.ts';
import { PLANNER, REVIEWER, planRequest, suggestionSchema } from './prompts.ts';
import type { PlanInput, ReviewInput, Suggestion } from './provider.ts';

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

interface GeminiResponse {
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  error?: { message?: string };
}

// Used when the chosen model is busy, slow or returns no usable answer.
const BACKUP_MODEL = 'gemini-3.5-flash-lite';
const TIMEOUT_MS = 30_000;

async function ask<T>(instructions: string, parts: Part[], schema: z.ZodType<T>): Promise<T> {
  try {
    return await askModel(config.geminiModel, instructions, parts, schema);
  } catch (error) {
    if (config.geminiModel === BACKUP_MODEL) throw error;
    console.warn(`${config.geminiModel} failed (${errorMessage(error)}). Trying ${BACKUP_MODEL}.`);
    return askModel(BACKUP_MODEL, instructions, parts, schema);
  }
}

async function askModel<T>(model: string, instructions: string, parts: Part[], schema: z.ZodType<T>): Promise<T> {
  const { $schema, ...responseJsonSchema } = z.toJSONSchema(schema);
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => ({}))) as GeminiResponse;
  if (!response.ok) {
    throw Object.assign(new Error(body.error?.message ?? 'The Gemini request failed'), { status: response.status });
  }
  const [candidate] = body.candidates ?? [];
  const text = candidate?.content?.parts?.filter(({ thought }) => !thought).map((part) => part.text ?? '').join('');
  if (!text) throw new Error(`Gemini returned no answer (${candidate?.finishReason ?? 'blocked'})`);
  return schema.parse(JSON.parse(text));
}

export async function generateScenarios(input: PlanInput): Promise<ScenarioDraft[]> {
  return (await ask(PLANNER, [{ text: planRequest(input) }], planSchema)).scenarios;
}

export async function suggestFixes({ objective, failures, runDir }: ReviewInput): Promise<Suggestion[]> {
  const parts: Part[] = [{ text: `Objective: ${objective}` }];
  for (const { id, name, status, expectedResult, error, steps, consoleErrors, screenshot } of failures) {
    parts.push({ text: JSON.stringify({ id, name, status, expectedResult, error, steps, consoleErrors }) });
    if (screenshot) {
      parts.push({ inlineData: { mimeType: 'image/png', data: await readFile(path.join(runDir, screenshot), 'base64') } });
    }
  }
  return (await ask(REVIEWER, parts, suggestionSchema)).suggestions;
}
