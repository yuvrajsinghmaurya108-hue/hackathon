import path from 'node:path';
import { config } from '../config.js';
import { newContext } from './browser.js';
import { describeStep, isCheck } from './scenarios.js';
import { parseApprovedUrl } from './urlPolicy.js';

/** The website did not do what the test expected. */
class CheckFailed extends Error {}

const short = (text, max = 200) => (text.length > max ? `${text.slice(0, max)}…` : text);

/** Reads a value repeatedly until it is accepted or the step times out. */
async function waitFor(read, accept, explain) {
  const deadline = Date.now() + config.stepTimeoutMs;
  let last;
  let readError;
  do {
    try {
      last = await read();
      readError = undefined;
      if (accept(last)) return;
    } catch (error) {
      readError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  } while (Date.now() < deadline);
  throw new CheckFailed(readError ? `Could not read the page: ${readError.message.split('\n')[0]}` : explain(last));
}

async function runStep(page, { action, target, value }) {
  const timeout = config.stepTimeoutMs;
  const element = () => page.locator(target).first();
  const read = { timeout: 1_000 };

  switch (action) {
    case 'goto': {
      const response = await page.goto(target, {
        waitUntil: 'domcontentloaded',
        timeout: config.navigationTimeoutMs,
      });
      if (response && response.status() >= 400) {
        throw new CheckFailed(`${target} returned HTTP ${response.status()}`);
      }
      return;
    }
    case 'click': return element().click({ timeout });
    case 'fill': return element().fill(value, { timeout });
    case 'select': await element().selectOption(value, { timeout }); return;
    case 'press': return element().press(value, { timeout });
    case 'expectVisible':
      return waitFor(() => element().isVisible(), Boolean, () => `${target} is not visible on ${page.url()}`);
    case 'expectText':
      return waitFor(
        () => page.locator(target || 'body').first().innerText(read),
        (text) => text.toLowerCase().includes(value.toLowerCase()),
        (text) => `Expected text "${value}" but found "${short(text)}"`,
      );
    case 'expectValue':
      return waitFor(
        () => element().inputValue(read),
        (actual) => actual === value,
        (actual) => `Expected ${target} to hold "${value}" but it holds "${short(actual)}"`,
      );
    case 'expectUrlContains':
      return waitFor(
        () => page.url(),
        (url) => url.includes(value),
        (url) => `Expected the URL to contain "${value}" but it is ${url}`,
      );
    case 'expectTitleContains':
      return waitFor(
        () => page.title(),
        (title) => title.toLowerCase().includes(value.toLowerCase()),
        (title) => `Expected the title to contain "${value}" but it is "${title}"`,
      );
    case 'expectNoBrokenImages':
      await page.waitForLoadState('load', { timeout: config.navigationTimeoutMs });
      return waitFor(
        () => page.evaluate(() =>
          [...document.images].filter((img) => img.complete && img.src && !img.naturalWidth).map((img) => img.src)),
        (broken) => broken.length === 0,
        (broken) => `${broken.length} image(s) did not load: ${short(broken.join(', '))}`,
      );
    default:
      throw new Error(`Unknown action: ${action}`);
  }
}

/**
 * Runs one scenario in a clean browser session.
 *   passed  - every step ran and every check was true
 *   failed  - a check was false, or a page returned an HTTP error
 *   blocked - a step could not be carried out, so nothing was proved
 */
export async function runScenario(browser, scenario, runDir, { prepareContext } = {}) {
  const started = Date.now();
  const context = await newContext(browser);
  const steps = scenario.steps.map((step) => ({ description: describeStep(step), status: 'not run' }));
  const consoleErrors = [];
  let status = 'blocked';
  let error = null;
  let screenshot = null;
  let timedOut = false;
  let index = 0;

  const timer = setTimeout(() => {
    timedOut = true;
    context.close().catch(() => {});
  }, config.testTimeoutMs);

  try {
    await prepareContext?.(context);
    const page = await context.newPage();
    page.on('pageerror', (err) => consoleErrors.push(short(err.message)));
    page.on('console', (msg) => msg.type() === 'error' && consoleErrors.push(short(msg.text())));

    try {
      for (; index < scenario.steps.length; index++) {
        await runStep(page, scenario.steps[index]);
        parseApprovedUrl(page.url()); // stops if the site led us somewhere unapproved
        steps[index].status = 'passed';
      }
      status = scenario.steps.some((step) => isCheck(step.action)) ? 'passed' : 'blocked';
    } catch (err) {
      status = err instanceof CheckFailed && !timedOut ? 'failed' : 'blocked';
      steps[index].status = status;
      error = timedOut
        ? `The test took longer than ${config.testTimeoutMs / 1000} seconds.`
        : `Step ${index + 1} (${steps[index].description}): ${err.message.split('\n')[0]}`;
      const file = `${scenario.id}.png`;
      await page
        .screenshot({ path: path.join(runDir, file), timeout: 5_000 })
        .then(() => { screenshot = file; })
        .catch(() => {});
    }
  } catch (err) {
    error = `The browser session could not start: ${err.message.split('\n')[0]}`;
  } finally {
    clearTimeout(timer);
    await context.close().catch(() => {});
  }

  return {
    ...scenario,
    steps,
    status,
    error,
    screenshot,
    consoleErrors: consoleErrors.slice(0, 5),
    durationMs: Date.now() - started,
  };
}
