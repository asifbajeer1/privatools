import type { NextApiRequest, NextApiResponse } from 'next';
import type { VisitorResponse } from '../../lib/engagement';
import { acceptsJson, allowAttempt, clientAddress, engagementConfig, keyedDigest, looksAutomated, readVisitorStats, recordVisitor, utcDay, uuidPattern } from '../../lib/server/engagement';
import { engagementEnvironment } from '../../lib/server/engagement-env';

export const config = { api: { bodyParser: { sizeLimit: '1kb' } } };

export default async function visitors(req: NextApiRequest, res: NextApiResponse<VisitorResponse>) {
  res.setHeader('Cache-Control', 'no-store');
  const unavailable = { state: 'unavailable', canRecord: false } as const;
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json(unavailable);
  }

  const config = engagementConfig(engagementEnvironment());
  if (!config) return res.status(req.method === 'GET' ? 200 : 503).json(unavailable);
  const day = utcDay();
  const address = clientAddress(req);
  const canRecord = !!address && req.headers['sec-gpc'] !== '1' && !looksAutomated(req.headers['user-agent']);

  try {
    if (req.method === 'GET') {
      return res.status(200).json({ ...await readVisitorStats(config.db, day), canRecord });
    }
    if (!acceptsJson(req, config.origin)) return res.status(403).json(unavailable);
    if (!canRecord || !address) return res.status(200).json({ ...await readVisitorStats(config.db, day), canRecord: false });
    const visitorId: unknown = req.body?.visitorId;
    if (typeof visitorId !== 'string' || !uuidPattern.test(visitorId)) return res.status(400).json(unavailable);

    const rateKey = keyedDigest(config.secret, 'visitor-rate', `${day}/${address}`);
    if (!await allowAttempt(config.db, 'visitors', rateKey, 60)) return res.status(429).json(unavailable);
    await recordVisitor(config.db, keyedDigest(config.secret, 'visitor', visitorId), day);
    return res.status(200).json({ ...await readVisitorStats(config.db, day), canRecord, recorded: true });
  } catch {
    return res.status(req.method === 'GET' ? 200 : 503).json(unavailable);
  }
}
