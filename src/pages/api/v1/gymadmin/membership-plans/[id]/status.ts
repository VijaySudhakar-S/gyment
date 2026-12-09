import { withPermission } from '@/lib/gymadmin/permissions';
/** PATCH /api/v1/gymadmin/membership-plans/:id/status  { status: 'Active' | 'Disabled' } or { isActive } */
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { updatePlan } from '@/lib/gymadmin/plans/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const b = req.body || {};
  const isActive = typeof b.isActive === 'boolean' ? b.isActive : b.status === 'Active';
  try {
    const p = await updatePlan(req.db!, String(req.query.id || ''), { isActive });
    return ok(res, p, p.isActive ? `“${p.name}” is available for new members again.` : `“${p.name}” is hidden from new sign-ups. Existing members keep it.`);
  } catch (e) {
    return sendTeamError(res, e, 'Could not change the plan status.');
  }
}

export default withGymAuth(withPermission('plans.edit', withPlan({ feature: 'membership_management' }, handler)));
