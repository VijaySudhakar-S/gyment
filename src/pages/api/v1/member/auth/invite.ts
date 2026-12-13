/**
 * GET  /api/v1/member/auth/invite?t=TOKEN   → { firstName, gymName, mode }
 * POST /api/v1/member/auth/invite { t, pin, confirmPin?, newPin? } → signed in
 * The one-time WhatsApp link a gym sends to set up the member app.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { acceptInvite, inviteInfo } from '@/lib/member-app/auth';
import { okJson, sendMemberError } from '@/lib/member-app/http';
import { addHit, clientIp, hitsIn } from '@/lib/http/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const key = `member:invite:${clientIp(req)}`;
  if (hitsIn(key, 15 * 60 * 1000) >= 40) return res.status(429).json({ status: false, message: 'Too many tries. Please wait a few minutes.' });
  addHit(key);
  try {
    if (req.method === 'GET') return okJson(res, await inviteInfo(req.query.t));
    if (req.method === 'POST') {
      const { t, pin, confirmPin, newPin } = req.body || {};
      return okJson(res, await acceptInvite(t, { pin, confirmPin, newPin }), 'You’re all set');
    }
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendMemberError(res, e, 'Could not open this link. Please try again.');
  }
}
