import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

if (!process.argv[2]) throw new Error('Pass the path to the Wrangler dry-run worker.js bundle.');
const scriptPath = resolve(process.argv[2]);
const origin = 'https://privatools.example.test';
const storage = await mkdtemp(join(tmpdir(), 'privatools-d1-'));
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
    FEEDBACK_ENABLED: '1',
    FEEDBACK_HMAC_KEY: 'local-test-only-feedback-secret-at-least-32-bytes',
  },
  d1Databases: { PRIVATOOLS_DB: 'engagement-test-db', FEEDBACK_DB: 'feedback-test-db' },
  serviceBindings: {
    ASSETS: () => new Response(null, { status: 404 }),
    WORKER_SELF_REFERENCE: 'privatools',
  },
  outboundService: (req) => { throw new Error(`Unexpected outbound request to ${new URL(req.url).origin}`); },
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

  assert.deepEqual(await (await request('/api/feedback')).json(), { available: false });
  const feedbackDb = await runtime.getD1Database('FEEDBACK_DB');
  const feedbackSql = await readFile(new URL('../migrations/0002_feedback.sql', import.meta.url), 'utf8');
  for (const statement of (sql + feedbackSql).split(';').map((line) => line.trim()).filter(Boolean)) {
    await feedbackDb.prepare(statement).run();
  }
  assert.deepEqual(await (await request('/api/feedback')).json(), { available: true });
  const sample = { category: 'Suggestion', message: "Harmless 'local' Worker test.", email: 'visitor@example.test', website: '', requestId: randomUUID(), pagePath: '/pdf/merge' };
  assert.equal((await request('/api/feedback', { ...sample, website: 'spam' })).status, 400);
  assert.equal((await request('/api/feedback', { ...sample, pagePath: '/pdf/merge?private=1' })).status, 400);
  assert.equal((await request('/api/feedback', sample, { origin: 'https://other.example.test' })).status, 403);
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.deepEqual(await (await request('/api/feedback', sample)).json(), { status: 'accepted', reference: sample.requestId });
  }
  assert.equal((await request('/api/feedback', { ...sample, message: 'Different' })).status, 409);
  const row = await feedbackDb.prepare('SELECT * FROM feedback WHERE reference = ?').bind(sample.requestId).first();
  assert.equal(row.page_path, sample.pagePath);
  assert.equal(row.email, sample.email);
  assert.equal(row.message, sample.message);
  assert.ok(Number.isFinite(Date.parse(row.submitted_at)));
  assert.equal(await feedbackDb.prepare('SELECT count(*) AS count FROM feedback').first('count'), 1);
  await request('/api/feedback', { ...sample, requestId: randomUUID() });
  assert.equal((await request('/api/feedback', { ...sample, requestId: randomUUID() })).status, 429);
  console.log('Worker feedback: migration readiness, validation, idempotency, conflict, private D1 persistence and limits passed.');

  if (process.env.PLAYWRIGHT_BASE_URL) {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.route('**/api/feedback', async (route) => {
        const postData = route.request().postDataJSON() ?? undefined;
        const response = await request('/api/feedback', postData, { 'cf-connecting-ip': '192.0.2.11' });
        await route.fulfill({ status: response.status, contentType: 'application/json', body: await response.text() });
      });
      await page.goto(new URL('/contact?page=%2Fpdf%2Fmerge', process.env.PLAYWRIGHT_BASE_URL).href);
      const form = page.getByRole('form', { name: 'Send feedback' });
      await form.getByLabel('Feedback type').selectOption('Suggestion');
      await form.getByRole('textbox', { name: 'What would you like us to improve?' }).fill('Synthetic browser-to-D1 check');
      await form.getByRole('button', { name: 'Send feedback' }).click();
      const status = form.getByRole('status');
      await status.filter({ hasText: /Reference [a-f0-9-]+/ }).waitFor();
      const reference = (await status.textContent()).match(/Reference ([a-f0-9-]+)/)[1];
      const submission = await feedbackDb.prepare('SELECT message, email, page_path FROM feedback WHERE reference = ?').bind(reference).first();
      assert.deepEqual(submission, { message: 'Synthetic browser-to-D1 check', email: '', page_path: '/pdf/merge' });
      console.log('Chromium feedback form → bundled Worker → D1 row passed with a displayed reference.');
    } finally {
      await browser.close();
    }
  }
} finally {
  await runtime?.dispose();
  await rm(storage, { recursive: true, force: true });
}
