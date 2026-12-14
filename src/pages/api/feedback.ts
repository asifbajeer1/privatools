import type { NextApiRequest, NextApiResponse } from 'next';
import { acceptsJson, allowAttempt, clientAddress, engagementConfig, keyedDigest, parseFeedback, utcDay } from '../../lib/server/engagement';
import { engagementEnvironment } from '../../lib/server/engagement-env';
import { feedbackDigest, feedbackPage, feedbackReady, findFeedback, storeFeedback } from '../../lib/server/feedback-storage';

export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

export default async function feedback(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const env = engagementEnvironment();
  const config = env.FEEDBACK_ENABLED === '1' && engagementConfig({
    SITE_URL: env.SITE_URL,
    PRIVATOOLS_DB: env.FEEDBACK_DB,
    PRIVATOOLS_HMAC_KEY: env.FEEDBACK_HMAC_KEY,
  });
  const address = clientAddress(req);
  if (req.method === 'GET') {
    if (config && address) {
      try {
        await feedbackReady(config.db);
        return res.status(200).json({ available: true });
      } catch {
        console.error('PrivaTools feedback storage readiness check failed');
      }
    }
    return res.status(200).json({ available: false });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ status: 'rejected' });
  }
  if (!config || !address) return res.status(503).json({ status: 'unavailable' });
  if (!acceptsJson(req, config.origin)) return res.status(403).json({ status: 'rejected' });
  const message = parseFeedback(req.body);
  const pagePath = message && feedbackPage(req.body);
  if (!message || !pagePath) return res.status(400).json({ status: 'invalid' });

  try {
    const { db, secret } = config;
    const rateKey = keyedDigest(secret, 'feedback-rate', `${utcDay()}/${address}`);
    if (!await allowAttempt(db, 'feedback-address', rateKey, 4)) {
      return res.status(429).json({ status: 'limited' });
    }
    const digest = feedbackDigest(secret, message, pagePath);
    const existing = await findFeedback(db, message.requestId);
    if (existing) {
      return existing.request_digest === digest
        ? res.status(200).json({ status: 'accepted', reference: existing.reference })
        : res.status(409).json({ status: 'rejected' });
    }
    if (!await allowAttempt(db, 'feedback-total', 'all', 60)) {
      return res.status(429).json({ status: 'limited' });
    }
    const reference = await storeFeedback(db, message, pagePath, digest);
    return reference
      ? res.status(200).json({ status: 'accepted', reference })
      : res.status(409).json({ status: 'rejected' });
  } catch {
    console.error('PrivaTools feedback storage write failed');
    return res.status(503).json({ status: 'unavailable' });
  }
}
