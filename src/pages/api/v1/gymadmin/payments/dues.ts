/** GET /api/v1/gymadmin/payments/dues?search= — every plan period with money still owed, oldest end date first. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { listDues } from '@/lib/gymadmin/payments/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await listDues(req.db!, String(req.query.search || '').slice(0, 60)));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load dues.');
  }
}

export default withGymAuth(withPermission('payments.collect', withPlan({ feature: 'payments' }, handler)));
