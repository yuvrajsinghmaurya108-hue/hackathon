import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { createAuthRouter } from '../routes/auth.ts';
import type { UserStore } from '../services/auth.ts';
import type { User } from '../types.ts';

config.jwtSecret = 'test-secret-'.repeat(4);

const rows: (User & { passwordHash: string })[] = [];
const users: UserStore = {
  findUnique: async ({ where }) =>
    rows.find((row) => ('id' in where ? row.id === where.id : row.email === where.email)) ?? null,
  create: async ({ data }) => {
    if (rows.some((row) => row.email === data.email)) throw Object.assign(new Error('Duplicate'), { code: 'P2002' });
    const row = { id: `user-${rows.length + 1}`, role: 'TESTER' as const, ...data };
    rows.push(row);
    return row;
  },
};

const app = express();
app.use(express.json());
app.use('/auth', createAuthRouter(users));
app.get('/admin', requireAuth(users), requireRole('ADMIN'), (req, res) => { res.json({ ok: true }); });
const server = app.listen(0, '127.0.0.1');

const account = { name: 'Test User', email: 'user@example.com', password: 'password-1' };
let cookie = '';

async function call(method: string, path: string, body?: unknown, cookieHeader = '') {
  const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', cookie: cookieHeader },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json(), setCookie: response.headers.get('set-cookie') ?? '' };
}

before(async () => {
  if (!server.listening) await once(server, 'listening');
  // The role must be ignored: nobody can register as an admin.
  const result = await call('POST', '/auth/register', { ...account, email: ' User@Example.com ', role: 'ADMIN' });
  assert.equal(result.status, 201);
  assert.deepEqual(result.data, { id: 'user-1', name: 'Test User', email: 'user@example.com', role: 'TESTER' });
  assert.match(result.setCookie, /HttpOnly; SameSite=Strict/);
  cookie = result.setCookie.split(';')[0];
});
after(() => server.close());

test('stores a hash, not the password', () => {
  assert.match(rows[0].passwordHash, /^\$2/);
});

test('rejects invalid and duplicate registrations', async () => {
  assert.equal((await call('POST', '/auth/register', account)).status, 409);
  assert.equal((await call('POST', '/auth/register', { ...account, email: 'nope' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { ...account, password: 'short' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { ...account, password: 'x'.repeat(73) })).status, 400);
});

test('logs in only with the right password and hides which emails exist', async () => {
  const good = await call('POST', '/auth/login', account);
  assert.equal(good.status, 200);
  assert.equal('passwordHash' in good.data, false);
  const wrong = await call('POST', '/auth/login', { ...account, password: 'wrong' });
  const unknown = await call('POST', '/auth/login', { ...account, email: 'other@example.com' });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(wrong.data, unknown.data);
  assert.deepEqual((await call('POST', '/auth/login')).data, { error: 'Enter your email.' });
});

test('accepts only a valid token', async () => {
  const token = (secret: string, expiresIn: number) =>
    `testpilot_token=${jwt.sign({}, secret, { subject: 'user-1', expiresIn })}`;
  assert.equal((await call('GET', '/auth/me', undefined, cookie)).status, 200);
  assert.equal((await call('GET', '/auth/me')).status, 401);
  assert.equal((await call('GET', '/auth/me', undefined, token('another-secret', 60))).status, 401);
  assert.equal((await call('GET', '/auth/me', undefined, token(config.jwtSecret, -5))).status, 401);
});

test('checks the current role', async () => {
  assert.equal((await call('GET', '/admin', undefined, cookie)).status, 403);
  rows[0].role = 'ADMIN';
  assert.equal((await call('GET', '/admin', undefined, cookie)).status, 200);
});

test('logout clears the cookie', async () => {
  assert.match((await call('POST', '/auth/logout')).setCookie, /testpilot_token=;.*1970/);
});
