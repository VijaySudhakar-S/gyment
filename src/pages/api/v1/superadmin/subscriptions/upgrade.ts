import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { applyUpgrade, previewUpgrade } from '@/lib/billing/service';
import { sendBillingError, actorId, paymentView } from '@/lib/billing/http';

/**
 * GET  ?gymId&planId&billingCycle → quote (allowed? credit, net payable, reason if not)
 * POST { gymId, planId, billingCycle, payment? } → upgrade now
 * Upgrades only; downgrades and switches happen at renewal.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const src = req.method === 'GET' ? req.query : req.body || {};
  const gymId = typeof src.gymId === 'string' ? src.gymId : '';
  const planId = typeof src.planId === 'string' ? src.planId : '';
  const cycle = src.billingCycle === 'YEARLY' ? 'YEARLY' : 'MONTHLY';
  if (!gymId || !planId) return res.status(400).json({ status: false, message: 'gymId and planId are required' });

  try {
    if (req.method === 'GET') {
      return res.status(200).json({ status: true, data: await previewUpgrade(gymId, planId, cycle) });
    }
    if (req.method === 'POST') {
      const payment = req.body?.payment && typeof req.body.payment === 'object' ? req.body.payment : null;
      const r = await applyUpgrade({ gymId, planId, cycle, actorAdminId: actorId(req), payment });
      return res.status(200).json({
        status: true,
        message: r.payment ? `Upgraded · ${r.payment.receiptNo}` : r.quote.netPayable > 0 ? 'Upgraded — invoice pending' : 'Upgraded — covered by credit',
        data: {
          subscriptionId: r.subscription.id,
          invoiceNo: r.subscription.invoiceNo ?? null,
          quote: r.quote,
          payment: r.payment ? paymentView(r.payment) : null,
          paymentWarning: r.paymentWarning,
        },
      });
    }
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (error) {
    return sendBillingError(res, error, 'Upgrade failed');
  }
}

export default withSuperAdminAuth(handler);
