/**
 * GET   /api/v1/member/me — profile, gym contact, my gyms
 * PATCH /api/v1/member/me { weeklyGoal?, hideFromLeaderboard?, weightGoalKg? }
 */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { memberMe, updateMe } from '@/lib/member-app/service';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return okJson(res, await memberMe(req.db, req.member.gymId, req.member.id));
    if (req.method === 'PATCH') return okJson(res, await updateMe(req.db, req.member.id, req.body || {}, req.entitlements), 'Saved');
    res.setHeader('Allow', ['GET', 'PATCH']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendMemberError(res, e, 'Could not load your profile.');
  }
}

export default withMemberAuth(handler);
