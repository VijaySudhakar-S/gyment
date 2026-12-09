import { withPermission } from '@/lib/gymadmin/permissions';
import { requireDiscountAllowed } from '@/lib/gymadmin/permissions';
/** POST /api/v1/gymadmin/members/:id/renew  RenewPayload — adds the next period (no overlaps) and records any payment. */
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { renewMember } from '@/lib/gymadmin/members/profile';
import { logActivity } from '@/lib/gymadmin/members/actions';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    await requireDiscountAllowed(req, req.body?.discount);
    const r = await renewMember(req.db!, String(req.query.id || ''), req.user!.id, req.body || {});
    await logActivity(req.db!, String(req.query.id), 'renew', `Renewed on ${r.plan} (${r.startDate} → ${r.endDate})${r.due > 0 ? `, ₹${r.due.toLocaleString('en-IN')} due` : ''}`, req.user!.name);
    return ok(res, r, r.due > 0 ? `Renewed on ${r.plan}. ₹${r.due.toLocaleString('en-IN')} is still due.` : `Renewed on ${r.plan}.`);
  } catch (e) {
    return sendTeamError(res, e, 'Could not renew the membership.');
  }
}

export default withGymAuth(withPermission('payments.collect', withPlan({ feature: 'membership_management' }, handler)));
