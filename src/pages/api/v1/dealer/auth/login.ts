/** POST /api/v1/dealer/auth/login { phone, pin } */
import type { NextApiRequest, NextApiResponse } from 'next';
import { dealerLogin } from '@/lib/dealer/auth';
import { okJson, sendDealerError } from '@/lib/dealer/http';
import { addHit, clientIp, hitsIn } from '@/lib/http/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const key = `dealer:login:${clientIp(req)}`;
  if (hitsIn(key, 15 * 60 * 1000) >= 30) return res.status(429).json({ status: false, message: 'Too many tries from this network. Please wait a few minutes.' });
  addHit(key);
  try {
    return okJson(res, await dealerLogin(req.body?.phone, req.body?.pin));
  } catch (e) {
    return sendDealerError(res, e, 'Could not sign you in. Please try again.');
  }
}
