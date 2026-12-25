import { config } from '../config.js';
import { newContext } from './browser.js';
import { UserError, parseApprovedUrl } from './urlPolicy.js';

/** Runs inside the page: lists visible controls, each with a unique CSS selector. */
function readPage() {
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  };
  const unique = (selector) => document.querySelectorAll(selector).length === 1;
  const selectorFor = (el) => {
    if (el.id && unique(`#${CSS.escape(el.id)}`)) return `#${CSS.escape(el.id)}`;
    for (const attr of ['data-test', 'data-testid', 'name', 'href']) {
      const value = el.getAttribute(attr);
      if (!value) continue;
      const selector = `${el.localName}[${attr}=${JSON.stringify(value)}]`;
      if (unique(selector)) return selector;
    }
    const parts = [];
    for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
      const index = [...node.parentElement.children].indexOf(node) + 1;
      parts.unshift(`${node.localName}:nth-child(${index})`);
    }
    return parts.join(' > ');
  };
  const clean = (text) => (text ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const list = (query, limit, map) =>
    [...document.querySelectorAll(query)]
      .filter(visible)
      .slice(0, limit)
      .map((el) => ({ selector: selectorFor(el), ...map(el) }));

  return {
    title: document.title,
    heading: clean(document.querySelector('h1, h2')?.innerText),
    text: (document.body?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1500),
    links: list('a[href]', 30, (el) => ({ text: clean(el.innerText || el.ariaLabel), href: el.href })),
    buttons: list('button, input[type=submit], input[type=button], [role=button]', 25, (el) => ({
      text: clean(el.innerText || el.value || el.ariaLabel),
    })),
    fields: list('input:not([type=hidden], [type=submit], [type=button]), select, textarea', 25, (el) => ({
      type: el.type,
      label: clean(el.labels?.[0]?.innerText || el.ariaLabel || el.placeholder || el.name),
      required: el.required,
    })),
    brokenImages: [...document.images].filter((img) => img.complete && img.src && !img.naturalWidth).length,
  };
}

export async function exploreSite(browser, startUrl, onProgress = () => {}) {
  const context = await newContext(browser);
  const pages = [];
  const queue = [startUrl.href];
  const seen = new Set(queue);

  try {
    while (queue.length && pages.length < config.maxPages) {
      const url = queue.shift();
      const isStart = url === startUrl.href;
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text().slice(0, 200));
      });

      try {
        onProgress(`Exploring ${url}`);
        const response = await page.goto(url, {
          waitUntil: 'domcontentloaded',
          timeout: config.navigationTimeoutMs,
        });
        await page.waitForLoadState('load', { timeout: 5_000 }).catch(() => {});
        await page.waitForTimeout(500); // lets client-rendered pages draw
        const finalUrl = parseApprovedUrl(page.url());
        const data = await page.evaluate(readPage);
        pages.push({ url: finalUrl.href, status: response?.status() ?? null, ...data, errors: errors.slice(0, 5) });

        for (const { href } of data.links) {
          const link = new URL(href);
          link.hash = '';
          if (link.origin !== finalUrl.origin || seen.has(link.href)) continue;
          if (/log-?out|sign-?out|delete|remove|\.(pdf|zip|exe|dmg|jpe?g|png)$/i.test(link.pathname)) continue;
          seen.add(link.href);
          queue.push(link.href);
        }
      } catch (error) {
        // A broken inner page is worth reporting; a broken start page ends the run.
        if (isStart) {
          if (error instanceof UserError) throw error;
          throw new UserError(`Could not open ${url}: ${error.message.split('\n')[0]}`);
        }
        onProgress(`Skipped ${url}: ${error.message.split('\n')[0]}`);
      } finally {
        await page.close().catch(() => {});
      }
    }
  } finally {
    await context.close().catch(() => {});
  }
  return pages;
}
