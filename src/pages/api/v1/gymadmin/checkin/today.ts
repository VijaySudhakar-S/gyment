/** GET /api/v1/gymadmin/checkin/today — today's check-ins (India day), counts and hourly spread. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { todayBoard } from '@/lib/gymadmin/checkin/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    res.setHeader('Cache-Control', 'no-store');
    return ok(res, await todayBoard(req.db!));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load today’s check-ins.');
  }
}

export default withGymAuth(withPermission('checkin', withPlan({ feature: 'attendance_front_desk' }, handler)));
