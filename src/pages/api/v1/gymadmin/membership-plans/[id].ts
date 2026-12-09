/**
 * GET    /api/v1/gymadmin/membership-plans/:id
 * PUT    /api/v1/gymadmin/membership-plans/:id   Partial<PlanPayload>  (price/duration changes affect future sign-ups only)
 * DELETE /api/v1/gymadmin/membership-plans/:id   only if no subscription ever used it (409 PLAN_IN_USE otherwise)
 */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getPlan, removePlan, updatePlan } from '@/lib/gymadmin/plans/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  const db = req.db!;
  const id = String(req.query.id || '');
  try {
    if (req.method === 'GET') return ok(res, await getPlan(db, id));
    if (req.method === 'PUT' || req.method === 'PATCH') {
      const p = await updatePlan(db, id, req.body || {});
      return ok(res, p, `“${p.name}” was updated.`);
    }
    if (req.method === 'DELETE') {
      const r = await removePlan(db, id);
      return ok(res, r, `“${r.name}” was deleted.`);
    }
    res.setHeader('Allow', ['GET', 'PUT', 'PATCH', 'DELETE']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (e) {
    return sendTeamError(res, e, 'Could not update the plan.');
  }
}

export default withGymAuth(withPermission((r) => (r.method === 'GET' ? 'plans.view' : 'plans.edit'), withPlan({ feature: 'membership_management' }, handler)));
