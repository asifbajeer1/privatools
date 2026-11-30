import { getSitemapRoutes } from '../site-url.ts';
import { keyedDigest, type EngagementDatabase, type parseFeedback } from './engagement.ts';

const acceptedPages = new Set(getSitemapRoutes());

export function feedbackPage(body: Record<string, unknown>) {
  const path = body.pagePath;
  if (path === undefined) return '/'; // Older form clients submitted from the homepage.
  return typeof path === 'string' && acceptedPages.has(path) ? path : null;
}

type Feedback = NonNullable<ReturnType<typeof parseFeedback>>;

export function feedbackDigest(secret: string, message: Feedback, path: string) {
  return keyedDigest(secret, 'feedback-request', JSON.stringify([message.category, message.message, message.email, path]));
}

export function findFeedback(db: EngagementDatabase, reference: string) {
  return db.prepare('SELECT reference, request_digest FROM feedback WHERE reference = ?')
    .bind(reference).first<{ reference: string; request_digest: string }>();
}

export async function storeFeedback(db: EngagementDatabase, feedback: Feedback, path: string, digest: string) {
  const timestamp = new Date().toISOString();
  await db.prepare('DELETE FROM feedback WHERE submitted_at < ?')
    .bind(new Date(Date.now() - 90 * 86_400_000).toISOString()).run();
  const row = await db.prepare(`
    INSERT INTO feedback (reference, category, message, email, page_path, submitted_at, request_digest)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (reference) DO UPDATE SET reference = excluded.reference
    WHERE request_digest = excluded.request_digest
    RETURNING reference
  `).bind(feedback.requestId, feedback.category || 'General feedback', feedback.message, feedback.email, path, timestamp, digest)
    .first<{ reference: string }>();
  return row?.reference ?? null;
}

export async function feedbackReady(db: EngagementDatabase) {
  await db.prepare('SELECT reference, request_digest FROM feedback LIMIT 0').run();
  await db.prepare('SELECT attempts FROM request_limits LIMIT 0').run();
}
