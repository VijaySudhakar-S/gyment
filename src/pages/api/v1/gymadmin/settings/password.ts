/** POST /api/v1/gymadmin/settings/password { currentPassword, newPassword, confirmPassword } */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { changePassword } from '@/lib/gymadmin/settings/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await changePassword(req.user!.id, req.body || {}), 'Password changed.');
  } catch (e) {
    return sendTeamError(res, e, 'Could not change the password.');
  }
}

export default withGymAuth(handler);
