/** GET / PUT /api/v1/gymadmin/settings/membership — gym rules (reminder days, grace, dues, "not coming"). Owner only to change. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getRules, saveRules } from '@/lib/gymadmin/settings/service';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return ok(res, await getRules(req.db!));
    if (req.method === 'PUT') {
      if (req.user!.role !== 'GYM_ADMIN') throw new TeamError('Only the gym owner can change rules.', 403);
      return ok(res, await saveRules(req.db!, req.body || {}), 'Rules saved.');
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save rules.');
  }
}

export default withGymAuth(handler);
