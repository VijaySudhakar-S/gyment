/** GET /api/v1/member/home — card, today, streak and next workout in one call. */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { memberHome } from '@/lib/member-app/service';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await memberHome(req.db, req.member.gymId, req.member.id, req.entitlements));
  } catch (e) {
    return sendMemberError(res, e, 'Could not load your home screen.');
  }
}

export default withMemberAuth(handler);
