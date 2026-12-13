/** POST /api/v1/member/me/pin { currentPin, pin, confirmPin } — change my PIN (every gym using the same PIN moves too). */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { changePin } from '@/lib/member-app/auth';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await changePin(req.member.gymId, req.member.id, req.body || {}), 'PIN changed');
  } catch (e) {
    return sendMemberError(res, e, 'Could not change your PIN.');
  }
}

export default withMemberAuth(handler);
