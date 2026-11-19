/**
 * Shared test harness.
 *
 * Every test file boots the real Express app against a throw-away SQLite file
 * (never data/studio.sqlite) so tests cannot touch the live studio database.
 * The harness exports `api()` — a fetch wrapper that keeps the session cookie —
 * and `login()`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'asms-test-'));

// Must be set before anything imports server/config.js
process.env.NODE_ENV = 'test';
process.env.SQLITE_FILE = path.join(TMP, 'test.sqlite');
process.env.APP_SECRET = 'test-secret-'.padEnd(48, 'x');
process.env.ADMIN_EMAIL = 'admin@astrosivam.com';
process.env.ADMIN_PASSWORD = 'TestPassw0rd!';
process.env.META_APP_ID = '';
process.env.META_APP_SECRET = '';
process.env.PUBLIC_BASE_URL = '';
process.env.RATE_LIMIT_PER_MIN = '100000';
process.env.RATE_LIMIT_AUTH_PER_MIN = '100000';
process.env.RATE_LIMIT_GENERATE_PER_MIN = '100000';
process.env.RATE_LIMIT_PUBLISH_PER_MIN = '100000';

export const tmpDir = TMP;

let base = null;
let cookie = '';

export async function boot() {
  if (base) return base;
  const { app } = await import('../index.js');
  const { initDb } = await import('../db/index.js');
  const { migrate, ensureAdminBootstrap } = await import('../db/migrate.js');
  const { seedDatabase } = await import('../db/seed.js');
  await initDb();
  await migrate();
  await seedDatabase({ quiet: true });
  await ensureAdminBootstrap();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  // Do not keep the test process alive once the assertions are finished.
  server.unref?.();
  base = `http://127.0.0.1:${server.address().port}`;
  return base;
}

/** fetch() against the test server, carrying the session cookie. */
export async function api(method, url, body) {
  await boot();
  const headers = { accept: 'application/json' };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.getSetCookie?.() || [];
  for (const c of setCookie) {
    const pair = c.split(';')[0];
    if (pair.startsWith('asms_session=')) cookie = pair;
  }
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text.slice(0, 400) };
  }
  return { status: res.status, headers: res.headers, body: json };
}

export const get = (url) => api('GET', url);
export const post = (url, body = {}) => api('POST', url, body);
export const patch = (url, body = {}) => api('PATCH', url, body);
export const put = (url, body = {}) => api('PUT', url, body);
export const del = (url) => api('DELETE', url);

/**
 * A fresh, cookieless client. Used to prove that an endpoint rejects anonymous
 * callers even after the shared client has signed in.
 */
export async function anonymous(method, url, body) {
  await boot();
  const headers = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  return { status: res.status, body: json };
}

let signedIn = false;
export async function login() {
  if (signedIn) return;
  const res = await post('/api/auth/login', { email: 'admin@astrosivam.com', password: 'TestPassw0rd!' });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  signedIn = true;
}

export function fakePng(width = 64, height = 64) {
  // 1×1 transparent PNG scaled by the probe, good enough for validation tests
  const bytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  return `data:image/png;base64,${bytes.toString('base64')}`;
}

export const randomId = () => crypto.randomBytes(4).toString('hex');
