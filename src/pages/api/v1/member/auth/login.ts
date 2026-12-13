/**
 * POST /api/v1/member/auth/login { phone, pin, gymId? }
 * Mobile + 6-digit PIN. If the PIN opens several gyms, returns them to choose from (send gymId next).
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { memberLogin } from '@/lib/member-app/auth';
import { okJson, sendMemberError } from '@/lib/member-app/http';
import { addHit, clientIp, hitsIn } from '@/lib/http/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const key = `member:login:${clientIp(req)}`;
  if (hitsIn(key, 15 * 60 * 1000) >= 30) return res.status(429).json({ status: false, message: 'Too many tries from this network. Please wait a few minutes.' });
  addHit(key);
  try {
    const { phone, pin, gymId } = req.body || {};
    return okJson(res, await memberLogin(phone, pin, gymId));
  } catch (e) {
    return sendMemberError(res, e, 'Could not sign you in. Please try again.');
  }
}
