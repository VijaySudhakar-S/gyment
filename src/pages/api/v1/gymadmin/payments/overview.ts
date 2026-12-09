/** GET /api/v1/gymadmin/payments/overview?range=month — now / to collect / received (with breakdowns). */
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymRole, withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { paymentsOverview } from '@/lib/gymadmin/payments/overview';
import { ok, pick, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await paymentsOverview(req.db!, pick(req.query.range, ['7d', 'month', 'last_month', '90d'] as const, 'month')));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load payments.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], withPlan({ feature: 'payments' }, handler)));
