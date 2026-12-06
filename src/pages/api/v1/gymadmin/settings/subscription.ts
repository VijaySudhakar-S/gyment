/** GET /api/v1/gymadmin/settings/subscription — GYMENT plan, what it includes, usage vs limits, bills. Owner only. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getSubscription } from '@/lib/gymadmin/settings/service';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    if (req.user!.role !== 'GYM_ADMIN') throw new TeamError('Only the gym owner can see the subscription.', 403);
    return ok(res, await getSubscription(req.db!, req.user!.gymId));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the subscription.');
  }
}

export default withGymAuth(handler);
