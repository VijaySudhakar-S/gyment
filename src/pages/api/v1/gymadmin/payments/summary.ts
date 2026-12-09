/** GET /api/v1/gymadmin/payments/summary — today, this month, dues, method split, last 14 days. */
import { can, withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { paymentSummary } from '@/lib/gymadmin/payments/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await paymentSummary(req.db!, (await can(req, 'payments.view_all')) ? undefined : req.user!.id));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the payment summary.');
  }
}

export default withGymAuth(withPermission('payments.collect', withPlan({ feature: 'payments' }, handler)));
