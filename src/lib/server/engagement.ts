import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { NextApiRequest } from 'next';
import { feedbackEmailLimit, feedbackMessageLimit, feedbackTypes, type VisitorStats } from '../engagement.ts';

type SqlValue = string | number;
type Statement = {
  bind(...values: SqlValue[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
};
export type EngagementDatabase = {
  prepare(sql: string): Statement;
};

export type EngagementEnvironment = {
  PRIVATOOLS_DB?: EngagementDatabase;
  SITE_URL?: string;
  PRIVATOOLS_HMAC_KEY?: string;
  RESEND_API_KEY?: string;
  FEEDBACK_FROM?: string;
  FEEDBACK_TO?: string;
};

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const utcDay = (now = new Date()) => now.toISOString().slice(0, 10);

export function engagementConfig(env: EngagementEnvironment) {
  if (!env.PRIVATOOLS_DB || !env.PRIVATOOLS_HMAC_KEY || env.PRIVATOOLS_HMAC_KEY.length < 32 || !env.SITE_URL) return null;
  try {
    const site = new URL(env.SITE_URL);
    if (site.protocol !== 'https:' || site.username || site.password) return null;
    return { db: env.PRIVATOOLS_DB, secret: env.PRIVATOOLS_HMAC_KEY, origin: site.origin };
  } catch {
    return null;
  }
}

export function acceptsJson(req: NextApiRequest, origin: string) {
  return req.headers.origin === origin
    && typeof req.headers['content-type'] === 'string'
    && /^application\/json(?:\s*;|$)/i.test(req.headers['content-type']);
}

export function clientAddress(req: NextApiRequest) {
  const address = req.headers['cf-connecting-ip'];
  return typeof address === 'string' && isIP(address) ? address : null;
}

export function keyedDigest(secret: string, scope: string, value: string) {
  return createHmac('sha256', secret).update(scope).update('\0').update(value).digest('hex');
}

export async function allowAttempt(db: EngagementDatabase, scope: string, key: string, maximum: number, now = Date.now()) {
  const hour = 3_600_000;
  const windowStart = Math.floor(now / hour) * hour;
  await db.prepare('DELETE FROM request_limits WHERE scope = ? AND window_start < ?')
    .bind(scope, windowStart).run();
  const row = await db.prepare(`
    INSERT INTO request_limits (scope, rate_key, window_start, attempts)
    VALUES (?, ?, ?, 1)
    ON CONFLICT (scope, rate_key, window_start) DO UPDATE SET attempts = attempts + 1
    WHERE attempts < ?
    RETURNING attempts
  `).bind(scope, key, windowStart, maximum).first<{ attempts: number }>();
  return row !== null;
}

export async function recordVisitor(db: EngagementDatabase, visitorKey: string, day: string) {
  await db.prepare(`
    INSERT INTO visitors (visitor_key, first_day, last_day) VALUES (?, ?, ?)
    ON CONFLICT (visitor_key) DO UPDATE SET last_day = excluded.last_day
    WHERE visitors.last_day < excluded.last_day
  `).bind(visitorKey, day, day).run();
}

export async function readVisitorStats(db: EngagementDatabase, day: string): Promise<VisitorStats> {
  const stats = await db.prepare(`
    SELECT (SELECT COUNT(*) FROM visitors) AS total,
           (SELECT COUNT(*) FROM visitors WHERE last_day = ?) AS today,
           (SELECT MIN(first_day) FROM visitors) AS since
  `).bind(day).first<{ total: number; today: number; since: string | null }>();
  return stats?.since ? { state: 'ready', total: stats.total, today: stats.today, since: stats.since } : { state: 'collecting' };
}

export function looksAutomated(userAgent: string | undefined) {
  return !userAgent || /bot\b|crawler|spider|headless|curl|wget|python-requests|lighthouse|playwright/i.test(userAgent);
}

function validEmail(value: string) {
  return value.length <= feedbackEmailLimit && /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])$/i.test(value)
    && value.indexOf('@') <= 64;
}

export function mailConfig(env: EngagementEnvironment) {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.FEEDBACK_FROM?.trim();
  const to = env.FEEDBACK_TO?.trim();
  return apiKey && from && to && validEmail(from) && validEmail(to) ? { apiKey, from, to } : null;
}

export function parseFeedback(body: unknown) {
  if (!body || typeof body !== 'object') return null;
  const { category, message, email, website, requestId } = body as Record<string, unknown>;
  if (
    typeof category !== 'string' || (category !== '' && !feedbackTypes.some((type) => type === category))
    || typeof message !== 'string' || message.length > feedbackMessageLimit || !message.trim()
    || typeof email !== 'string' || email.length > feedbackEmailLimit || (email !== '' && !validEmail(email))
    || website !== '' || typeof requestId !== 'string' || !uuidPattern.test(requestId)
  ) return null;
  return { category, message: message.trim(), email, requestId };
}

export async function sendFeedback(
  config: NonNullable<ReturnType<typeof mailConfig>>,
  feedback: NonNullable<ReturnType<typeof parseFeedback>>,
  fetchEmail = fetch,
) {
  const response = await fetchEmail('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `privatools-feedback/${feedback.requestId}`,
    },
    body: JSON.stringify({
      from: config.from,
      to: [config.to],
      subject: `PrivaTools feedback: ${feedback.category || 'General feedback'}`,
      text: feedback.message,
      ...(feedback.email && { reply_to: feedback.email }),
    }),
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return false;
  const result: unknown = await response.json();
  return !!(result && typeof result === 'object' && 'id' in result && typeof result.id === 'string' && result.id.trim());
}
