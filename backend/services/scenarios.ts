import { z } from 'zod';
import { config } from '../config.ts';
import type { Action, Scenario, ScenarioDraft, Step } from '../types.ts';
import { errorMessage } from './errors.ts';
import { errorSummary, parseApprovedUrl } from './urlPolicy.ts';

export const ACTIONS = [
  'goto', 'click', 'fill', 'select', 'press',
  'expectVisible', 'expectText', 'expectValue',
  'expectUrlContains', 'expectTitleContains', 'expectNoBrokenImages',
] as const satisfies readonly Action[];

export const isCheck = (action: Action): boolean => action.startsWith('expect');

const NEEDS_TARGET = new Set<Action>(['goto', 'click', 'fill', 'select', 'press', 'expectVisible', 'expectValue']);
const NEEDS_VALUE = new Set<Action>(['select', 'press', 'expectText', 'expectUrlContains', 'expectTitleContains']);

export const planSchema = z.object({
  scenarios: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      expectedResult: z.string(),
      steps: z.array(z.object({ action: z.enum(ACTIONS), target: z.string(), value: z.string() })),
    }),
  ),
});

export type RawScenario = z.infer<typeof planSchema>['scenarios'][number];
export type Step = RawScenario['steps'][number];
export type Scenario = RawScenario & { id: string };

/**
 * Keeps only scenarios that are safe and able to prove something: complete
 * steps, approved URLs, and at least one check. Returns { scenarios, rejected }.
 */
export function prepareScenarios(
  rawScenarios: ScenarioDraft[],
  startUrl: string | URL,
): { scenarios: Scenario[]; rejected: string[] } {
  const scenarios: ScenarioDraft[] = [];
  const rejected: string[] = [];

  for (const raw of rawScenarios) {
    try {
      const steps = raw.steps.map((step) => {
        if (NEEDS_TARGET.has(step.action) && !step.target) throw new Error(`${step.action} has no target`);
        if (NEEDS_VALUE.has(step.action) && !step.value) throw new Error(`${step.action} has no value`);
        return step.action === 'goto'
          ? { ...step, target: parseApprovedUrl(step.target, startUrl).href }
          : { ...step };
      });
      if (!steps.some((step) => isCheck(step.action))) throw new Error('it does not check anything');
      if (steps.length > 25) throw new Error('it has too many steps');
      if (steps[0].action !== 'goto') steps.unshift({ action: 'goto', target: String(startUrl), value: '' });
      scenarios.push({ ...raw, steps });
    } catch (error) {
      rejected.push(`${raw.name}: ${errorMessage(error)}`);
    }
  }

  return {
    scenarios: scenarios.slice(0, config.maxTests).map((scenario, i) => ({ id: `TC-${i + 1}`, ...scenario })),
    rejected,
  };
}

export function describeStep({ action, target, value }: Step): string {
  switch (action) {
    case 'goto': return `Open ${target}`;
    case 'click': return `Click ${target}`;
    case 'fill': return `Type "${value}" into ${target}`;
    case 'select': return `Choose "${value}" in ${target}`;
    case 'press': return `Press ${value} in ${target}`;
    case 'expectVisible': return `Check that ${target} is visible`;
    case 'expectText': return `Check that ${target || 'the page'} contains "${value}"`;
    case 'expectValue': return `Check that ${target} holds "${value}"`;
    case 'expectUrlContains': return `Check that the URL contains "${value}"`;
    case 'expectTitleContains': return `Check that the page title contains "${value}"`;
    case 'expectNoBrokenImages': return 'Check that every image loads';
  }
}
