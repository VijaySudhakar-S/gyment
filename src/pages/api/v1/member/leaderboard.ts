/** GET /api/v1/member/leaderboard — top 10 this month by check-in days, plus my rank. Plan: leaderboard. */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { memberLeaderboard } from '@/lib/member-app/service';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await memberLeaderboard(req.db, req.member.id));
  } catch (e) {
    return sendMemberError(res, e, 'Could not load the leaderboard.');
  }
}

export default withMemberAuth(handler, { feature: ['member_streaks', 'member_leaderboard'] });
