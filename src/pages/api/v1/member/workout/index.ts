/** GET /api/v1/member/workout — my active plans, today's ticks and the last 30 days. Plan: trainer workouts. */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { memberFeatures, memberWorkout } from '@/lib/member-app/service';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await memberWorkout(req.db, req.member.id, memberFeatures(req.entitlements)));
  } catch (e) {
    return sendMemberError(res, e, 'Could not load your workout.');
  }
}

export default withMemberAuth(handler, { feature: 'trainer_workouts' });
