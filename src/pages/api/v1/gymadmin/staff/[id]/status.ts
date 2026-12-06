/** PATCH /api/v1/gymadmin/staff/:id/status  { status: 'ACTIVE' | 'INACTIVE' }  (kept for older clients; same rules as PATCH /staff/:id) */
import type { NextApiResponse } from 'next';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { updateStaff } from '@/lib/gymadmin/team/staff';
import { ok, sendTeamError } from '@/lib/gymadmin/team/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const raw = String(req.body?.status || '').toUpperCase();
  try {
    const m = await updateStaff(req.user!.gymId, req.user!.id, String(req.query.id || ''), { status: raw === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE' });
    return ok(res, m, m.status === 'ACTIVE' ? `${m.name} can sign in again.` : `${m.name} can no longer sign in.`);
  } catch (e) {
    return sendTeamError(res, e, 'Could not update staff status.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], handler));
