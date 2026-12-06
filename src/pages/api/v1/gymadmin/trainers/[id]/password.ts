/** POST /api/v1/gymadmin/trainers/:id/password  { password, confirmPassword } — only for accounts that belong to this gym alone */
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { resetTrainerPassword } from '@/lib/gymadmin/team/trainers';
import { ok, sendTeamError } from '@/lib/gymadmin/team/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const { password, confirmPassword } = req.body || {};
    return ok(res, await resetTrainerPassword(req.db!, req.user!.gymId, String(req.query.id || ''), password, confirmPassword), 'Password changed.');
  } catch (e) {
    return sendTeamError(res, e, 'Could not change the password.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], withPlan({ feature: 'trainers' }, handler)));
