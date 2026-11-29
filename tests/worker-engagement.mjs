import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

if (!process.argv[2]) throw new Error('Pass the path to the Wrangler dry-run worker.js bundle.');
const scriptPath = resolve(process.argv[2]);
const origin = 'https://privatools.example.test';
const storage = await mkdtemp(join(tmpdir(), 'privatools-d1-'));
const outgoing = [];
let reject = false;
const options = {
  name: 'privatools',
  scriptPath,
  modules: true,
  modulesRoot: dirname(scriptPath),
  compatibilityDate: '2026-11-20',
  compatibilityFlags: ['nodejs_compat'],
  bindings: {
    SITE_URL: origin,
    PRIVATOOLS_HMAC_KEY: 'local-test-only-stable-secret-at-least-32-bytes',
    RESEND_API_KEY: 'local-test-not-a-provider-key',
    FEEDBACK_FROM: 'sender@example.test',
    FEEDBACK_TO: 'inbox@example.test',
  },
  d1Databases: { PRIVATOOLS_DB: 'engagement-test-db' },
  serviceBindings: {
    ASSETS: () => new Response(null, { status: 404 }),
    WORKER_SELF_REFERENCE: 'privatools',
  },
  outboundService: async (req) => {
    assert.equal(req.url, 'https://api.resend.com/emails');
    outgoing.push(await req.json());
    return reject ? Response.json({ error: 'local simulated rejection' }, { status: 403 }) : Response.json({ id: 'fake-local-id' });
  },
};
const startRuntime = () => new Miniflare(convertV4MiniflareOptions({
  workers: [options], resourcePersistencePath: storage, telemetry: { enabled: false },
}));

let runtime;
async function request(path, body, customHeaders = {}) {
  return runtime.dispatchFetch(origin + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      origin, 'user-agent': 'Mozilla/5.0',
      'cf-connecting-ip': '192.0.2.10', 'content-type': 'application/json',
      ...customHeaders,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
try {
  runtime = startRuntime();
  const db = await runtime.getD1Database('PRIVATOOLS_DB');
  const sql = await readFile(new URL('../migrations/0001_engagement.sql', import.meta.url), 'utf8');
  for (const statement of sql.split(';').map((line) => line.trim()).filter(Boolean)) await db.prepare(statement).run();

  assert.deepEqual(await (await request('/api/visitors')).json(), { state: 'collecting', canRecord: true });
  const browser = randomUUID();
  assert.equal((await request('/api/visitors', { visitorId: browser }, { origin: 'https://other.example.test' })).status, 403);
  assert.equal((await (await request('/api/visitors', { visitorId: browser }, { 'sec-gpc': '1' })).json()).canRecord, false);
  assert.equal((await (await request('/api/visitors', { visitorId: browser }, { 'user-agent': 'Googlebot' })).json()).canRecord, false);
  assert.equal((await (await request('/api/visitors')).json()).state, 'collecting');
  for (const id of [browser, browser, randomUUID()]) {
    assert.equal((await (await request('/api/visitors', { visitorId: id })).json()).recorded, true);
  }
  await runtime.dispose();
  runtime = startRuntime();
  const stats = await (await request('/api/visitors')).json();
  assert.equal(stats.total, 2);
  assert.equal(stats.today, 2);
  assert.match(stats.since, /^\d{4}-\d{2}-\d{2}$/);
  console.log('Worker + D1: consent POST, reload deduplication, bot and GPC exclusion, origin checks and persistence across restart passed');

  assert.deepEqual(await (await request('/api/feedback')).json(), { available: true });
  const sample = { category: 'Suggestion', message: 'Harmless local Worker test.', email: 'visitor@example.test', website: '', requestId: randomUUID() };
  assert.equal((await request('/api/feedback', { ...sample, website: 'spam' })).status, 400);
  assert.equal((await request('/api/feedback', sample, { origin: 'https://other.example.test' })).status, 403);
  assert.equal(outgoing.length, 0);
  assert.deepEqual(await (await request('/api/feedback', sample)).json(), { status: 'accepted' });
  assert.equal(outgoing[0].text, sample.message);
  assert.equal(outgoing[0].reply_to, sample.email);
  reject = true;
  assert.equal((await request('/api/feedback', { ...sample, requestId: randomUUID() })).status, 502);
  await request('/api/feedback', { ...sample, requestId: randomUUID() });
  await request('/api/feedback', { ...sample, requestId: randomUUID() });
  assert.equal((await request('/api/feedback', { ...sample, requestId: randomUUID() })).status, 429);
  assert.equal(outgoing.length, 4);
  console.log('Worker feedback: validation, provider request, synthetic acceptance and rejection, and D1 rate limit passed. No email sent.');
} finally {
  await runtime?.dispose();
  await rm(storage, { recursive: true, force: true });
}
