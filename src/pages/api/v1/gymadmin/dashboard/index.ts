/** GET /api/v1/gymadmin/dashboard — today, things to do, this week. Money parts only if the plan has payments. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getGymEntitlements } from '@helpers/entitlements';
import { gymDashboard } from '@/lib/gymadmin/dashboard/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';
import { can } from '@/lib/gymadmin/permissions';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  if (req.user!.role === 'TRAINER') return res.status(403).json({ status: false, code: 'NOT_ALLOWED', message: 'Trainers use the trainer app.' });
  try {
    const ent = await getGymEntitlements(req.user!.gymId);
    const on = (k: string) => Boolean((ent?.enabledFeatures as Record<string, boolean> | undefined)?.[k]);
    const showMoney = on('payments') && (await can(req, 'dashboard.money'));
    return ok(res, await gymDashboard(req.db!, { payments: showMoney, checkin: on('attendance_front_desk'), owner: req.user!.role === 'GYM_ADMIN' }));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the dashboard.');
  }
}

export default withGymAuth(handler);
