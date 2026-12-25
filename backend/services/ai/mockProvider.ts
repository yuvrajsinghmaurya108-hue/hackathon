import type { PageData } from '../explorer.ts';
import type { Action, RawScenario, Step } from '../scenarios.ts';
import type { AiProvider } from './types.ts';

// Demo mode: test templates and rules, with no AI. The tests still run for real.

import type { Action, ScenarioDraft, Step } from '../../types.ts';
import type { ExploredPage } from '../explorer.ts';
import type { PlanInput, ReviewInput, Suggestion } from './provider.ts';

const step = (action: Action, target = '', value = ''): Step => ({ action, target, value });

const SAUCE_PASSWORD = 'secret_sauce'; // published on the Sauce Demo login page

function sauceDemo(url: string): ScenarioDraft[] {
  const login = (user: string, password = SAUCE_PASSWORD) => [
    step('goto', url),
    step('fill', '#user-name', user),
    step('fill', '#password', password),
    step('click', '#login-button'),
  ];
  const checkoutForm = (user: string) => [
    ...login(user),
    step('click', '#add-to-cart-sauce-labs-backpack'),
    step('click', '.shopping_cart_link'),
    step('click', '#checkout'),
    step('fill', '#first-name', 'Test'),
    step('fill', '#last-name', 'User'),
    step('fill', '#postal-code', '380001'),
    step('expectValue', '#first-name', 'Test'),
    step('expectValue', '#last-name', 'User'),
  ];
  return [
    {
      name: 'Login with a valid user',
      description: 'A standard user signs in with the correct password.',
      expectedResult: 'The product list opens.',
      steps: [...login('standard_user'), step('expectUrlContains', '', 'inventory'), step('expectVisible', '.inventory_list')],
    },
    {
      name: 'Login with a wrong password',
      description: 'A valid username is used with an incorrect password.',
      expectedResult: 'Login is refused and an error is shown.',
      steps: [...login('standard_user', 'wrong_password'), step('expectVisible', '[data-test="error"]')],
    },
    {
      name: 'Login with empty fields',
      description: 'The login form is submitted without any input.',
      expectedResult: 'The user is told that a username is required.',
      steps: [step('goto', url), step('click', '#login-button'), step('expectText', '[data-test="error"]', 'Username is required')],
    },
    {
      name: 'Complete a purchase',
      description: 'A standard user buys one product on the practice store.',
      expectedResult: 'The order confirmation is shown.',
      steps: [
        ...checkoutForm('standard_user'),
        step('click', '#continue'),
        step('click', '#finish'),
        step('expectText', '.complete-header', 'Thank you for your order'),
      ],
    },
    {
      name: 'Checkout form as problem_user',
      description: 'The "problem_user" account fills in the checkout form.',
      expectedResult: 'Every field keeps the text that was typed.',
      steps: checkoutForm('problem_user'),
    },
  ];
}

function generic(url: string, pages: ExploredPage[]): ScenarioDraft[] {
  const [home, ...others] = pages;
  const scenarios: ScenarioDraft[] = [];

  const control = home.fields[0] ?? home.buttons[0] ?? home.links[0];
  scenarios.push({
    name: 'Home page loads',
    description: 'Opens the submitted page and looks for its main content.',
    expectedResult: 'The page opens without an HTTP error and shows its content.',
    steps: [
      step('goto', url),
      step('expectVisible', control?.selector ?? 'body'),
      ...(home.title ? [step('expectTitleContains', '', home.title)] : []),
    ],
  });

  for (const page of [home, ...others]) {
    scenarios.push({
      name: `Images load on ${new URL(page.url).pathname}`,
      description: 'Looks for images that did not load.',
      expectedResult: 'Every image on the page loads.',
      steps: [step('goto', page.url), step('expectNoBrokenImages')],
    });
  }

  const textField = home.fields.find(({ type }) => ['text', 'email', 'search', 'textarea'].includes(type));
  if (textField) {
    const value = textField.type === 'email' ? 'test@example.com' : 'TestPilot';
    scenarios.push({
      name: `Field "${textField.label || textField.selector}" accepts input`,
      description: 'Types into the first text field.',
      expectedResult: 'The field keeps the text that was typed.',
      steps: [step('goto', url), step('fill', textField.selector, value), step('expectValue', textField.selector, value)],
    });
  }

  for (const page of others.slice(0, 2)) {
    const link = home.links.find(({ href }) => href.split('#')[0] === page.url);
    if (!link) continue;
    scenarios.push({
      name: `Link "${link.text || page.url}" works`,
      description: 'Follows a link from the home page.',
      expectedResult: 'The linked page opens.',
      steps: [step('goto', url), step('click', link.selector), step('expectUrlContains', '', new URL(page.url).pathname)],
    });
  }
  return scenarios;
}

export async function generateScenarios({ url, pages }: PlanInput): Promise<ScenarioDraft[]> {
  const isSauceLogin =
    /(^|\.)saucedemo\.com$/.test(new URL(url).hostname) &&
    pages[0].fields.some(({ selector }) => selector === '#user-name');
  return isSauceLogin ? sauceDemo(url) : generic(url, pages);
};

const RULES: [RegExp, string][] = [
  [/HTTP 4\d\d/, 'Check that the page exists and that the link and access rules are correct.'],
  [/HTTP 5\d\d/, 'The server reported an error. Check the server log for the time of this test.'],
  [/image\(s\) did not load/, 'Check the image paths, and that the files were deployed.'],
  [/to hold/, "The field did not keep what was typed. Check the field's change handler and that it updates its own state."],
  [/is not visible/, 'Check whether the element is rendered, hidden by CSS, or has a different selector.'],
  [/Expected the URL/, 'Navigation did not finish. Check the redirect or the click handler.'],
  [/Expected text/, 'Compare the text on the page with the expected text, and check that the data loaded.'],
  [/longer than/, 'The test ran out of time. Check for slow requests or an endless loading state.'],
];

export async function suggestFixes({ failures }: ReviewInput): Promise<Suggestion[]> {
  return failures.map(({ id, status, error }) => ({
    id,
    suggestion:
      status === 'blocked'
        ? 'A step could not be carried out. Check the screenshot to see whether the test or the website needs a fix.'
        : (RULES.find(([pattern]) => pattern.test(error ?? ''))?.[1] ?? 'Repeat the steps by hand and check the browser console.'),
  }));
};

export const mockProvider: AiProvider = { generateScenarios, suggestFixes };
