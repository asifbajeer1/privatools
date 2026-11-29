import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import {
  acceptsJson, allowAttempt, engagementConfig, keyedDigest, looksAutomated, mailConfig,
  parseFeedback, readVisitorStats, recordVisitor, sendFeedback,
} from '../src/lib/server/engagement.ts';

function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/0001_engagement.sql', import.meta.url), 'utf8'));
  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        bind(...values) {
          return { first: async () => statement.get(...values) ?? null, run: async () => statement.run(...values) };
        },
      };
    },
  };
  return { sqlite, db };
}

const secret = 'a-test-only-secret-for-deterministic-checks';
const sample = {
  category: 'Suggestion', message: '  Add an example. ', email: 'visitor@example.test',
  website: '', requestId: '02bb92ff-1ddd-4b53-b18e-01c3016af640',
};

test('visitor counts deduplicate reloads and distinguish all-time from daily counts', async () => {
  const { sqlite, db } = database();
  const day1 = '2026-11-22';
  const day2 = '2026-11-23';
  assert.deepEqual(await readVisitorStats(db, day1), { state: 'collecting' });
  const key = keyedDigest(secret, 'visitor', 'first-browser');
  await Promise.all(Array.from({ length: 10 }, () => recordVisitor(db, key, day1)));
  await recordVisitor(db, keyedDigest(secret, 'visitor', 'second-browser'), day1);
  assert.deepEqual(await readVisitorStats(db, day1), { state: 'ready', total: 2, today: 2, since: day1 });

  await recordVisitor(db, key, day2);
  await recordVisitor(db, key, day1);
  assert.deepEqual(await readVisitorStats(db, day2), { state: 'ready', total: 2, today: 1, since: day1 });
  assert.deepEqual(await readVisitorStats(db, '2026-11-24'), { state: 'ready', total: 2, today: 0, since: day1 });
  assert.equal(sqlite.prepare('SELECT visitor_key FROM visitors WHERE visitor_key = ?').get('first-browser'), undefined);
  sqlite.close();
});

test('rate limit uses atomic increments, separates keys and expires old buckets', async () => {
  const { sqlite, db } = database();
  const now = 3_600_000;
  const answers = await Promise.all(Array.from({ length: 6 }, () => allowAttempt(db, 'feedback', 'digest', 4, now)));
  assert.equal(answers.filter(Boolean).length, 4);
  assert.equal(await allowAttempt(db, 'feedback', 'another-digest', 4, now), true);
  assert.equal(await allowAttempt(db, 'feedback', 'digest', 4, now * 2), true);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM request_limits').get().n, 1);
  sqlite.close();
});

test('engagement requires a database, HTTPS origin, stable secret and same-origin JSON', () => {
  const { sqlite, db } = database();
  const env = { PRIVATOOLS_DB: db, SITE_URL: 'https://preview.example.test', PRIVATOOLS_HMAC_KEY: secret };
  assert.equal(engagementConfig({ ...env, PRIVATOOLS_HMAC_KEY: 'short' }), null);
  assert.equal(engagementConfig({ ...env, SITE_URL: 'http://preview.example.test' }), null);
  assert.equal(engagementConfig({ ...env, PRIVATOOLS_DB: undefined }), null);
  const { origin } = engagementConfig(env);
  assert.equal(acceptsJson({ headers: { origin, 'content-type': 'application/json; charset=UTF-8' } }, origin), true);
  assert.equal(acceptsJson({ headers: { origin: 'https://other.example.test', 'content-type': 'application/json' } }, origin), false);
  assert.equal(acceptsJson({ headers: { 'content-type': 'application/json' } }, origin), false);
  assert.equal(looksAutomated('Googlebot'), true);
  assert.equal(looksAutomated('Mozilla/5.0'), false);
  sqlite.close();
});

test('feedback rejects honeypot hits, invalid categories, oversized text and unsafe addresses', () => {
  assert.equal(parseFeedback(sample).message, 'Add an example.');
  for (const overrides of [
    { category: 'Unknown' }, { website: 'spam' }, { message: '  ' }, { message: 'a'.repeat(2001) },
    { email: 'person@example.test\r\nBcc: other@example.test' }, { email: 'not an email' }, { requestId: 'bad' },
  ]) assert.equal(parseFeedback({ ...sample, ...overrides }), null);
  assert.equal(mailConfig({ FEEDBACK_TO: 'inbox@example.test' }), null);
});

test('Resend acceptance requires a message ID and forwards only allowed fields', async () => {
  const config = mailConfig({ RESEND_API_KEY: 'fake', FEEDBACK_FROM: 'sender@example.test', FEEDBACK_TO: 'inbox@example.test' });
  const feedback = parseFeedback({ ...sample, uploadedFile: 'must not be sent', to: 'untrusted@example.test' });
  assert.equal(await sendFeedback(config, feedback, async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers['Idempotency-Key'], `privatools-feedback/${sample.requestId}`);
    assert.deepEqual(JSON.parse(options.body), {
      to: ['inbox@example.test'], from: 'sender@example.test', subject: 'PrivaTools feedback: Suggestion',
      text: 'Add an example.', reply_to: 'visitor@example.test',
    });
    return Response.json({ id: 'simulated-acceptance' });
  }), true);
  assert.equal(await sendFeedback(config, feedback, async () => Response.json({ error: 'denied' }, { status: 403 })), false);
  assert.equal(await sendFeedback(config, feedback, async () => Response.redirect('https://other.example.test')), false);
  assert.equal(await sendFeedback(config, { ...feedback, email: '' }, async (_url, options) => {
    assert.equal('reply_to' in JSON.parse(options.body), false);
    return Response.json({});
  }), false);
});
