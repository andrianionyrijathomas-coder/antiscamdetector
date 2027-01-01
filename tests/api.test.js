import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 4731;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'scamshield-test-'));
let server;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      // not ready yet
    }
    await sleep(250);
  }
  throw new Error('server did not become healthy');
}

function cookieFrom(res) {
  const raw = res.headers.getSetCookie?.() || [];
  const cookie = raw.find((c) => c.startsWith('ss_session='));
  return cookie ? cookie.split(';')[0] : '';
}

async function call(pathname, { method = 'GET', body, cookie } = {}) {
  const headers = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { res, json, cookie: cookieFrom(res) };
}

before(async () => {
  server = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT), DATA_DIR, NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  await waitForHealth();
});

after(() => {
  server?.kill('SIGTERM');
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
});

test('public scanning works and never claims guaranteed accuracy', async () => {
  const { res, json } = await call('/api/analyze', {
    method: 'POST',
    body: {
      text: 'URGENT: Your bank account is suspended. Verify now at http://secure-bank-verify.xyz/login and confirm your PIN or your account will be closed today.',
      contentType: 'sms'
    }
  });
  assert.equal(res.status, 200);
  assert.ok(['LOW', 'MEDIUM', 'HIGH'].includes(json.analysis.riskLevel));
  assert.equal(typeof json.analysis.riskScore, 'number');
  assert.ok(json.analysis.summary.length > 10);
  assert.ok(Array.isArray(json.analysis.reasons) && json.analysis.reasons.length >= 2);
  assert.ok(Array.isArray(json.analysis.recommendations) && json.analysis.recommendations.length >= 3);
  assert.match(json.disclaimer, /never guarantees 100% scam detection accuracy/i);
  assert.equal(json.saved, false);
});

test('full user journey: register, analyze, history, dashboard, premium request, logout, login', async () => {
  const email = `tester_${Date.now()}@example.com`;
  const password = 'Str0ng-Passw0rd!';

  // Register
  const reg = await call('/api/auth/register', {
    method: 'POST',
    body: { name: 'Test User', email, password }
  });
  assert.equal(reg.res.status, 201);
  assert.equal(reg.json.user.email, email);
  assert.equal(reg.json.user.plan, 'free');
  assert.ok(reg.cookie.startsWith('ss_session='), 'session cookie set');
  assert.equal(reg.json.user.passwordHash, undefined, 'password hash never exposed');
  const cookie = reg.cookie;

  // Duplicate registration rejected
  const dup = await call('/api/auth/register', {
    method: 'POST',
    body: { name: 'Someone', email, password }
  });
  assert.equal(dup.res.status, 409);

  // /me requires session
  const meNoAuth = await call('/api/auth/me');
  assert.equal(meNoAuth.res.status, 401);
  const me = await call('/api/auth/me', { cookie });
  assert.equal(me.res.status, 200);
  assert.equal(me.json.user.email, email);

  // Analysis while signed in is saved
  const scan = await call('/api/analyze', {
    method: 'POST',
    cookie,
    body: {
      text: 'Congratulations! You won a $50,000 lottery prize. Send a $200 advance fee via Western Union and share your national ID and PIN to claim your reward.',
      contentType: 'sms'
    }
  });
  assert.equal(scan.res.status, 200);
  const analysis = scan.json.analysis;
  assert.ok(['LOW', 'MEDIUM', 'HIGH'].includes(analysis.riskLevel));
  assert.equal(scan.json.saved, true);
  assert.ok(analysis.id, 'analysis id returned');
  assert.ok(analysis.recommendations.length >= 3);
  assert.equal(scan.json.usage.used, 1);

  // History lists the saved analysis
  const list = await call('/api/analyses', { cookie });
  assert.equal(list.res.status, 200);
  assert.equal(list.json.items.length, 1);
  assert.equal(list.json.items[0].id, analysis.id);

  // History filter by risk level
  const filtered = await call(`/api/analyses?risk=${analysis.riskLevel}`, { cookie });
  assert.equal(filtered.json.items.length, 1);
  const noneFiltered = await call('/api/analyses?risk=LOW&q=zzzz-no-match-zzzz', { cookie });
  assert.equal(noneFiltered.json.items.length, 0);

  // Dashboard aggregates
  const dash = await call('/api/dashboard', { cookie });
  assert.equal(dash.res.status, 200);
  assert.equal(dash.json.stats.total, 1);
  assert.equal(dash.json.stats.recent.length, 1);
  assert.equal(dash.json.stats.last7Days.length, 7);
  assert.equal(dash.json.stats.byRisk[analysis.riskLevel], 1);

  // Premium upgrade request is saved and idempotent
  const upgrade = await call('/api/billing/upgrade-request', {
    method: 'POST',
    cookie,
    body: { plan: 'premium', note: 'Interested in unlimited checks' }
  });
  assert.ok([200, 201].includes(upgrade.res.status));
  assert.equal(upgrade.json.status, 'pending');
  const upgradeAgain = await call('/api/billing/upgrade-request', {
    method: 'POST',
    cookie,
    body: { plan: 'premium', note: '' }
  });
  assert.equal(upgradeAgain.res.status, 200);
  const dash2 = await call('/api/dashboard', { cookie });
  assert.equal(dash2.json.upgradeRequest.status, 'pending');

  // Delete an analysis
  const del = await call(`/api/analyses/${analysis.id}`, { method: 'DELETE', cookie });
  assert.equal(del.res.status, 200);
  const listAfter = await call('/api/analyses', { cookie });
  assert.equal(listAfter.json.items.length, 0);

  // Logout clears session
  const out = await call('/api/auth/logout', { method: 'POST', cookie });
  assert.equal(out.res.status, 200);
  assert.match(out.cookie, /ss_session=$/);

  // Wrong password rejected
  const bad = await call('/api/auth/login', { method: 'POST', body: { email, password: 'wrong-password' } });
  assert.equal(bad.res.status, 401);

  // Correct password logs back in
  const login = await call('/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(login.res.status, 200);
  assert.equal(login.json.user.email, email);
  assert.ok(login.cookie.startsWith('ss_session='));
});

test('password hashes and input validation are enforced', async () => {
  const email = `hashcheck_${Date.now()}@example.com`;
  const password = 'Another-Good-Pass9';
  const reg = await call('/api/auth/register', { method: 'POST', body: { email, password } });
  assert.equal(reg.res.status, 201);

  const dbFile = path.join(DATA_DIR, 'scamshield.sqlite');
  const raw = fs.readFileSync(dbFile).toString('latin1');
  assert.equal(raw.includes(password), false, 'plaintext password must not be stored in the database');

  const short = await call('/api/auth/register', {
    method: 'POST',
    body: { email: `short_${Date.now()}@example.com`, password: '123' }
  });
  assert.equal(short.res.status, 400);

  const invalid = await call('/api/analyze', { method: 'POST', body: { text: 'hi' } });
  assert.equal(invalid.res.status, 400);
});
