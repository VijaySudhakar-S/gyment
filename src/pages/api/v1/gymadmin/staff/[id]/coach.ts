/** POST /api/v1/gymadmin/staff/:id/coach { on: boolean } — an admin also works as a trainer (same login). Gym admins only; plan: trainers. */
import type { NextApiResponse } from 'next';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { withPlan } from '@helpers/entitlements';
import { setAdminCoach } from '@/lib/gymadmin/team/trainers';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const on = req.body?.on === true;
    const r = await setAdminCoach(req.db!, req.user!.gymId, String(req.query.id || ''), on);
    return ok(res, r, on ? 'They can now coach members — same login.' : r.unassignedMembers ? `Trainer role turned off. ${r.unassignedMembers} member${r.unassignedMembers === 1 ? '' : 's'} became unassigned.` : 'Trainer role turned off.');
  } catch (e) {
    return sendTeamError(res, e, 'Could not change this.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], withPlan({ feature: 'trainers' }, handler)));
