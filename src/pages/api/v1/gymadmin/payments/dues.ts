/** GET /api/v1/gymadmin/payments/dues?page=&pageSize=&search= — plan periods with money still owed (paged, overdue first). */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { listDues } from '@/lib/gymadmin/payments/service';
import { ok, parsePaging, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await listDues(req.db!, parsePaging(req.query, 10)));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load dues.');
  }
}

export default withGymAuth(withPermission('payments.collect', withPlan({ feature: 'payments' }, handler)));
