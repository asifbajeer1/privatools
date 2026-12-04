import type { NextApiRequest, NextApiResponse } from 'next';
import { acceptsJson, allowAttempt, clientAddress, engagementConfig, keyedDigest, mailConfig, parseFeedback, sendFeedback, utcDay } from '../../lib/server/engagement';
import { engagementEnvironment } from '../../lib/server/engagement-env';

export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

export default async function feedback(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const env = engagementEnvironment();
  const config = engagementConfig(env);
  const mail = mailConfig(env);
  const address = clientAddress(req);
  if (req.method === 'GET') return res.status(200).json({ available: !!(config && mail && address) });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ status: 'rejected' });
  }
  if (!config || !mail || !address) return res.status(503).json({ status: 'unavailable' });
  if (!acceptsJson(req, config.origin)) return res.status(403).json({ status: 'rejected' });
  const message = parseFeedback(req.body);
  if (!message) return res.status(400).json({ status: 'invalid' });

  try {
    const rateKey = keyedDigest(config.secret, 'feedback-rate', `${utcDay()}/${address}`);
    const withinLimit = await allowAttempt(config.db, 'feedback-address', rateKey, 4)
      && await allowAttempt(config.db, 'feedback-total', 'all', 60);
    if (!withinLimit) return res.status(429).json({ status: 'limited' });
    if (await sendFeedback(mail, message)) return res.status(200).json({ status: 'accepted' });
  } catch {
    // Provider and database errors may contain sensitive data. Keep them out of responses and logs.
  }
  return res.status(502).json({ status: 'failed' });
}
