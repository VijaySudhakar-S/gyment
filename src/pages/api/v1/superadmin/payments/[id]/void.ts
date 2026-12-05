import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { voidPayment } from '@/lib/billing/service';
import { sendBillingError, actorId } from '@/lib/billing/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  }
  try {
    const state = await voidPayment({ paymentId: String(req.query.id || ''), reason: req.body?.reason, actorAdminId: actorId(req) });
    return res.status(200).json({ status: true, message: 'Payment voided', data: state });
  } catch (error) {
    return sendBillingError(res, error, 'Failed to void payment');
  }
}

export default withSuperAdminAuth(handler);
