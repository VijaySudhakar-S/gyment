/** GET /api/v1/member/plans — my membership periods (current, upcoming, past) and payments. */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { memberFeatures, memberPlans } from '@/lib/member-app/service';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await memberPlans(req.db, req.member.id, memberFeatures(req.entitlements)));
  } catch (e) {
    return sendMemberError(res, e, 'Could not load your plans.');
  }
}

export default withMemberAuth(handler);
