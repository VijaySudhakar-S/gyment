/** GET / PUT /api/v1/gymadmin/settings/profile — gym name, contact, timings, UPI. Anyone in the gym can read; only the owner can change. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getProfile, saveProfile } from '@/lib/gymadmin/settings/service';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return ok(res, await getProfile(req.db!, req.user!.gymId));
    if (req.method === 'PUT') {
      if (req.user!.role !== 'GYM_ADMIN') throw new TeamError('Only the gym owner can change gym details.', 403);
      return ok(res, await saveProfile(req.db!, req.user!.gymId, req.body || {}), 'Gym details saved.');
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save gym details.');
  }
}

export default withGymAuth(handler);
