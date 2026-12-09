/** GET /api/v1/gymadmin/checkin/missing?days=5 — members with a running plan who haven't come in lately. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { missingMembers } from '@/lib/gymadmin/checkin/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const days = Math.min(60, Math.max(2, Number(req.query.days) || 5));
  try {
    return ok(res, await missingMembers(req.db!, days));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the list.');
  }
}

export default withGymAuth(withPermission('checkin', withPlan({ feature: 'attendance_front_desk' }, handler)));
