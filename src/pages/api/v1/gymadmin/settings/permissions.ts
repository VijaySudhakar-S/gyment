/** GET — my effective permissions (any staff) + the front-desk settings (owner) · PUT — owner saves front-desk settings. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { permissionsFor } from '@/constants/staffPermissions';
import { getStaffPermissions, saveStaffPermissions } from '@/lib/gymadmin/permissions';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    const db = req.db!;
    if (req.method === 'GET') {
      const staff = await getStaffPermissions(db);
      return ok(res, { role: req.user!.role, ...permissionsFor(req.user!.role, staff), staff: req.user!.role === 'GYM_ADMIN' ? staff : null });
    }
    if (req.method === 'PUT') {
      if (req.user!.role !== 'GYM_ADMIN') throw new TeamError('Only the gym owner can change staff permissions.', 403);
      return ok(res, await saveStaffPermissions(db, req.body), 'Staff permissions saved');
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not load permissions.');
  }
}

export default withGymAuth(handler);
