/** GET /api/v1/gymadmin/payments/list?range=&method=&search=&page=&pageSize= — received payments + totals for the same filters. */
import { can, withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { isMethod, listPayments } from '@/lib/gymadmin/payments/service';
import { ok, parsePaging, pick, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const p = parsePaging(req.query);
    const m = String(req.query.method || 'all');
    return ok(
      res,
      await listPayments(req.db!, {
        ...p,
        range: pick(req.query.range, ['today', 'yesterday', 'week', '7d', 'month', 'last_month', '90d', 'all', 'custom'] as const, 'month'),
        method: isMethod(m) ? m : 'all',
        from: String(req.query.from || ''),
        to: String(req.query.to || ''),
        by: (await can(req, 'payments.view_all')) ? undefined : req.user!.id,
      }),
    );
  } catch (e) {
    return sendTeamError(res, e, 'Could not load payments.');
  }
}

export default withGymAuth(withPermission('payments.collect', withPlan({ feature: 'payments' }, handler)));
