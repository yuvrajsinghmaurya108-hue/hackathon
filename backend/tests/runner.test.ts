import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserContext } from 'playwright';
import type { BrowserContext } from 'playwright';
import type { TestStatus } from '../../shared/types.ts';
import { withBrowser } from '../services/browser.ts';
import { runScenario } from '../services/runner.ts';
import { prepareScenarios, type Action, type Step } from '../services/scenarios.ts';
import type { Action, Step, TestStatus } from '../types.ts';

const START = 'https://example.com/';
const HTML = `<title>Shop</title><input id="good"><input id="bad" oninput="this.value=''">
  <button onclick="document.querySelector('p').textContent='Saved'">Save</button><p></p><a href="https://elsewhere.test/">Out</a>`;

let dir: string;
before(async () => { dir = await mkdtemp(path.join(os.tmpdir(), 'testpilot-')); });
after(() => rm(dir, { recursive: true, force: true }));

const s = (action: Action, target = '', value = ''): Step => ({ action, target, value });
const prepareContext = (context: BrowserContext) =>
  context.route('**/*', (route) =>
    route.fulfill(
      route.request().url().endsWith('/missing')
        ? { status: 404, body: 'Not found' }
        : { status: 200, contentType: 'text/html', body: HTML },
    ));

test('results reflect what really happened', async () => {
  const cases: [TestStatus, Step[]][] = [
    ['passed', [s('goto', START), s('fill', '#good', 'hi'), s('expectValue', '#good', 'hi'), s('click', 'button'), s('expectText', '', 'saved')]],
    ['failed', [s('goto', START), s('fill', '#bad', 'hi'), s('expectValue', '#bad', 'hi')]],
    ['failed', [s('goto', `${START}missing`), s('expectText', '', 'Not found')]],
    ['blocked', [s('goto', START), s('click', '#nothing'), s('expectVisible', 'p')]],
    ['blocked', [s('goto', START), s('click', 'a'), s('expectUrlContains', '', 'elsewhere')]],
    ['blocked', [s('goto', START), s('click', 'button')]],
  ];
  await withBrowser(async (browser) => {
    const results = await Promise.all(
      cases.map(([, steps], i) => runScenario(browser, { id: `T${i}`, name: 'x', description: '', expectedResult: '', steps }, dir, { prepareContext })),
    );
    results.forEach((result, i) => assert.equal(result.status, cases[i][0], `case ${i}: ${result.error}`));
    assert.ok(existsSync(path.join(dir, results[1].screenshot!)));
  });
});

test('unusable scenarios are rejected before running', () => {
  const make = (steps: Step[]) => ({ name: 'x', description: '', expectedResult: '', steps });
  const { scenarios, rejected } = prepareScenarios(
    [
      make([s('click', 'button')]),
      make([s('goto', 'http://169.254.169.254/'), s('expectVisible', 'body')]),
      make([s('click'), s('expectVisible', 'body')]),
      make([]),
      make([s('expectVisible', 'body')]),
    ],
    START,
  );
  assert.equal(rejected.length, 4);
  assert.deepEqual(scenarios.map(({ id, steps }) => [id, steps[0].action]), [['TC-1', 'goto']]);
});
