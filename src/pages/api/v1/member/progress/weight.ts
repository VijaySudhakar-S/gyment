/**
 * POST   /api/v1/member/progress/weight { weightKg } → today's weight (marked "added by you")
 * DELETE /api/v1/member/progress/weight?id=…       → remove one you added
 * Plan: member progress.
 */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { addMyWeight, deleteMyWeight } from '@/lib/member-app/service';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'POST') return okJson(res, await addMyWeight(req.db, req.member.id, req.body || {}), 'Saved', 201);
    if (req.method === 'DELETE') return okJson(res, await deleteMyWeight(req.db, req.member.id, String(req.query.id || '')), 'Removed');
    res.setHeader('Allow', ['POST', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendMemberError(res, e, 'Not saved. Please try again.');
  }
}

export default withMemberAuth(handler, { feature: 'member_progress' });
