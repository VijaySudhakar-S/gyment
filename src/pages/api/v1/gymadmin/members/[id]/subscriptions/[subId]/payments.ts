/** POST /api/v1/gymadmin/members/:id/subscriptions/:subId/payments  CollectPayload — record a payment against the balance. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { logActivity } from '@/lib/gymadmin/members/actions';
import { collectPayment } from '@/lib/gymadmin/members/profile';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const r = await collectPayment(req.db!, String(req.query.id || ''), String(req.query.subId || ''), req.user!.id, req.body || {});
    await logActivity(req.db!, String(req.query.id), 'payment', `Collected ₹${r.amount.toLocaleString('en-IN')} (${r.invoiceNumber})`, req.user!.name);
    return ok(res, r, r.balance > 0 ? `₹${r.amount.toLocaleString('en-IN')} received (${r.invoiceNumber}). ₹${r.balance.toLocaleString('en-IN')} still due.` : `₹${r.amount.toLocaleString('en-IN')} received (${r.invoiceNumber}). All paid.`, 201);
  } catch (e) {
    return sendTeamError(res, e, 'Could not record the payment.');
  }
}

export default withGymAuth(withPermission('payments.collect', withPlan({ feature: 'membership_management' }, handler)));
