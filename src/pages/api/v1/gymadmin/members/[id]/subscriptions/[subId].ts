/**
 * PATCH  /api/v1/gymadmin/members/:id/subscriptions/:subId  { action: 'CANCEL' }
 * DELETE (same as cancel — kept for older clients)
 * Only periods with no money collected can be cancelled; the record is kept as CANCELLED for history.
 */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { logActivity } from '@/lib/gymadmin/members/actions';
import { cancelPeriod } from '@/lib/gymadmin/members/profile';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  const id = String(req.query.id || '');
  const subId = String(req.query.subId || '');
  try {
    if (req.method === 'DELETE' || (req.method === 'PATCH' && req.body?.action === 'CANCEL')) {
      const r = await cancelPeriod(req.db!, id, subId);
      await logActivity(req.db!, id, 'cancel', `Cancelled the ${r.plan} period`, req.user!.name);
      return ok(res, r, `${r.plan} period cancelled.`);
    }
    res.setHeader('Allow', ['PATCH', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not change this period.');
  }
}

export default withGymAuth(withPermission('members.manage', withPlan({ feature: 'membership_management' }, handler)));
