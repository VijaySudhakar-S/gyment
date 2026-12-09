/** GET /api/v1/gymadmin/members/:id/profile — everything the member page shows, in one call. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getMemberProfile } from '@/lib/gymadmin/members/profile';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await getMemberProfile(req.db!, String(req.query.id || ''), { gymId: req.user!.gymId, gymName: req.user!.gymName }));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the member.');
  }
}

export default withGymAuth(withPermission('members.view', withPlan({ feature: 'member_management' }, handler)));
