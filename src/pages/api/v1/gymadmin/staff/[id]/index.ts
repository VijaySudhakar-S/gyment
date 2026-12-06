/**
 * GET    /api/v1/gymadmin/staff/:id
 * PATCH  /api/v1/gymadmin/staff/:id   UpdateStaffPayload (name, phone, role, designation, status)
 * DELETE /api/v1/gymadmin/staff/:id   remove from this gym (the account itself stays)
 */
import type { NextApiResponse } from 'next';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { getStaff, removeStaff, updateStaff } from '@/lib/gymadmin/team/staff';
import { ok, sendTeamError } from '@/lib/gymadmin/team/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  const { gymId, id: meId } = req.user!;
  const id = String(req.query.id || '');
  try {
    if (req.method === 'GET') return ok(res, await getStaff(gymId, meId, id));
    if (req.method === 'PATCH') {
      const m = await updateStaff(gymId, meId, id, req.body || {});
      return ok(res, m, `${m.name} was updated.`);
    }
    if (req.method === 'DELETE') {
      const r = await removeStaff(gymId, meId, id);
      return ok(res, r, `${r.name} was removed from your team.`);
    }
    res.setHeader('Allow', ['GET', 'PATCH', 'DELETE']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (e) {
    return sendTeamError(res, e, 'Could not update staff. Please try again.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], handler));
