/** GET /api/v1/gymadmin/analytics?range=&from=&to=&cfrom=&cto= — sections allowed by the gym's analytics level. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan, getGymEntitlements } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { gymAnalytics } from '@/lib/gymadmin/analytics/service';
import { ok, pick, sendTeamError } from '@/lib/gymadmin/http';

const s = (v: unknown) => (typeof v === 'string' ? v : '');

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const ent = await getGymEntitlements(req.user!.gymId);
    const range = pick(req.query.range, ['7d', '28d', 'month', 'last_month', '3m', 'custom'] as const, 'month');
    return ok(res, await gymAnalytics(req.db!, ent?.analyticsLevel ?? 'basic', range, { from: s(req.query.from), to: s(req.query.to), cfrom: s(req.query.cfrom), cto: s(req.query.cto) }, pick(req.query.part, ['all', 'period', 'static'] as const, 'all')));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load analytics.');
  }
}

export default withGymAuth(withPermission('reports.view', withPlan({ analytics: 'basic' }, handler)));
