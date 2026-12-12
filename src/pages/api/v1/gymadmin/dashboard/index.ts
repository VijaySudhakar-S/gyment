/** GET /api/v1/gymadmin/dashboard — today, things to do, this week. Money parts only if the plan has payments. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getGymEntitlements } from '@helpers/entitlements';
import { adminDB } from '@loaders/prisma';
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
    const owner = req.user!.role === 'GYM_ADMIN';
    const data = await gymDashboard(req.db!, { payments: showMoney, checkin: on('attendance_front_desk'), owner });
    if (owner) {
      const db = req.db!;
      const [plans, firstVisit, trainers, staff] = await Promise.all([
        db.membershipPlan.count(),
        db.attendance.findFirst({ select: { id: true } }),
        db.trainer.count(),
        adminDB.gymUser.count({ where: { gymId: req.user!.gymId, role: { not: 'GYM_ADMIN' } } }),
      ]);
      const setup = { plan: plans > 0, member: data.members.total > 0, checkin: Boolean(firstVisit), team: trainers + staff > 0 };
      data.setup = Object.values(setup).every(Boolean) ? null : setup;
    }
    return ok(res, data);
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the dashboard.');
  }
}

export default withGymAuth(handler);
