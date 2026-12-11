/** GET /api/v1/gymadmin/members/:id/checkins?month=YYYY-MM — one month of check-ins (calendar + summary + 6-month trend). */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { withPermission } from '@/lib/gymadmin/permissions';
import { checkInMonth, validMonth } from '@/lib/gymadmin/members/checkins';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await checkInMonth(req.db!, String(req.query.id || ''), validMonth(req.query.month)));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load check-ins.');
  }
}

export default withGymAuth(withPermission('members.view', handler));
