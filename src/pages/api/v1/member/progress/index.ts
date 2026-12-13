/** GET /api/v1/member/progress?month=YYYY-MM — check-in calendar, 6-month trend, summary, measurements. */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { memberFeatures, memberProgress } from '@/lib/member-app/service';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await memberProgress(req.db, req.member.id, memberFeatures(req.entitlements), req.query.month));
  } catch (e) {
    return sendMemberError(res, e, 'Could not load your progress.');
  }
}

export default withMemberAuth(handler);
