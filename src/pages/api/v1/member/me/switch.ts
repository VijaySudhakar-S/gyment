/** POST /api/v1/member/me/switch { gymId } — open another gym I belong to (same mobile, PIN already set there). */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { switchMemberGym } from '@/lib/member-app/auth';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await switchMemberGym(req.member.gymId, req.member.id, String(req.body?.gymId || '')));
  } catch (e) {
    return sendMemberError(res, e, 'Could not switch gym.');
  }
}

export default withMemberAuth(handler);
