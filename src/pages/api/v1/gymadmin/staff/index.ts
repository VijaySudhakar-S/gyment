/**
 * GET  /api/v1/gymadmin/staff   ?page&pageSize&search&status=all|active|inactive&role=all|GYM_ADMIN|RECEPTIONIST
 * POST /api/v1/gymadmin/staff   CreateStaffPayload  (links an existing Gyment account, or creates one)
 * Gym admins only. Trainers are listed on /trainers, not here.
 */
import type { NextApiResponse } from 'next';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { createStaff, listStaff } from '@/lib/gymadmin/team/staff';
import { coachUserIds } from '@/lib/gymadmin/team/trainers';
import { ok, parsePaging, pick, sendTeamError } from '@/lib/gymadmin/team/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  const { gymId, id: meId } = req.user!;
  try {
    if (req.method === 'GET') {
      const p = parsePaging(req.query);
      const data = await listStaff(gymId, meId, {
        ...p,
        status: pick(req.query.status, ['all', 'active', 'inactive'] as const, 'all'),
        role: pick(req.query.role, ['all', 'GYM_ADMIN', 'RECEPTIONIST'] as const, 'all'),
      });
      const coaches = await coachUserIds(req.db!, data.items.filter((m) => m.role === 'GYM_ADMIN').map((m) => m.userId));
      return ok(res, { ...data, items: data.items.map((m) => ({ ...m, coach: coaches.has(m.userId) })) }, 'Staff fetched');
    }
    if (req.method === 'POST') {
      const { member, linkedExisting } = await createStaff(gymId, meId, req.body || {});
      return ok(res, member, linkedExisting ? `${member.name}'s existing Gyment account was added to your team.` : `${member.name} was added. They can sign in now.`, 201);
    }
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save staff. Please try again.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], handler));
