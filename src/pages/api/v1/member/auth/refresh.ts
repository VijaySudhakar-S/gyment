/** POST /api/v1/member/auth/refresh { refreshToken } — new tokens; re-checks gym, plan and app access. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { verifyRefreshToken } from '@/lib/auth/jwt';
import { refreshMember } from '@/lib/member-app/auth';
import { okJson, sendMemberError } from '@/lib/member-app/http';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const token = req.body?.refreshToken;
  if (typeof token !== 'string' || !token) return res.status(401).json({ status: false, message: 'Please sign in again.' });
  let d;
  try {
    d = await verifyRefreshToken(token);
  } catch {
    return res.status(401).json({ status: false, message: 'Please sign in again.' });
  }
  if (d.role !== 'MEMBER' || !d.id || !d.domain) return res.status(401).json({ status: false, message: 'Please sign in again.' });
  try {
    return okJson(res, await refreshMember({ id: d.id, domain: d.domain, demo: d.demo === true }));
  } catch (e) {
    return sendMemberError(res, e, 'Please sign in again.');
  }
}
