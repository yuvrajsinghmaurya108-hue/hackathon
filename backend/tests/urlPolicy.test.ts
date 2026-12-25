import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { withBrowser } from '../services/browser.ts';
import { isApprovedHost, isPublicAddress, parseApprovedUrl, resolvePublicHost } from '../services/urlPolicy.ts';

test('private and special addresses are not public', () => {
  for (const ip of ['127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.169.254', '0.0.0.0', '100.64.0.1',
    '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1']) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true);
});

test('host approval matches whole domains', () => {
  assert.equal(isApprovedHost('www.saucedemo.com', ['saucedemo.com']), true);
  assert.equal(isApprovedHost('evilsaucedemo.com', ['saucedemo.com']), false);
  assert.equal(isApprovedHost('saucedemo.com.evil.test', ['saucedemo.com']), false);
});

test('unsafe URLs are rejected', () => {
  for (const url of ['nonsense', 'file:///etc/passwd', 'http://localhost', 'https://u:p@example.com', 'https://example.com:8443']) {
    assert.throws(() => parseApprovedUrl(url), url);
  }
});

test('hosts that resolve locally are rejected', async () => {
  await assert.rejects(resolvePublicHost('localhost'), /private or local/);
  await assert.rejects(resolvePublicHost('[::1]'), /private or local/);
});

test('the browser cannot reach a local server', async () => {
  let hits = 0;
  const server = http.createServer((req, res) => { hits++; res.end('secret'); });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      for (const host of ['127.0.0.1', 'localhost']) {
        const response = await page.goto(`http://${host}:${port}/`).catch(() => null);
        assert.notEqual(response?.status(), 200);
      }
    });
    assert.equal(hits, 0);
  } finally {
    server.close();
  }
});
