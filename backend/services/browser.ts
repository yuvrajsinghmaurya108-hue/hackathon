import { chromium, type Browser, type BrowserContext } from 'playwright';
import { config } from '../config.ts';
import { startSafeProxy } from './safeProxy.ts';
import { errorMessage } from './errors.ts';
import { UserError } from './urlPolicy.ts';

/** Opens Chromium behind the safe proxy, runs the callback, and always cleans up. */
export async function withBrowser<T>(callback: (browser: Browser) => Promise<T>): Promise<T> {
  const proxy = await startSafeProxy();
  let browser: Browser | undefined;
  try {
    try {
      browser = await chromium.launch({
        headless: !config.showBrowser,
        slowMo: config.showBrowser ? 250 : 0,
        // <-loopback> stops Chromium from skipping the proxy for localhost.
        proxy: { server: proxy.url, bypass: '<-loopback>' },
        args: ['--force-webrtc-ip-handling-policy=disable_non_proxied_udp'],
      });
    } catch (error) {
      if (/Executable doesn't exist/.test(errorMessage(error))) {
        throw new UserError('Chromium is not installed. Run "npm run setup" in the backend folder.');
      }
      throw error;
    }
    return await callback(browser);
  } finally {
    await browser?.close().catch(() => {});
    await proxy.close();
  }
}

export function newContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: 'block',
    acceptDownloads: false,
  });
}
