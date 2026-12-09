/** GET /api/v1/gymadmin/checkin/search?q= — members matching name, mobile or code, with whether they can check in now. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { searchForCheckIn } from '@/lib/gymadmin/checkin/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await searchForCheckIn(req.db!, String(req.query.q || '')));
  } catch (e) {
    return sendTeamError(res, e, 'Search failed.');
  }
}

export default withGymAuth(withPermission('checkin', withPlan({ feature: 'attendance_front_desk' }, handler)));
