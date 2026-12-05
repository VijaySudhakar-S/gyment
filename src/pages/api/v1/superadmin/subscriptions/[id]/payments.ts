/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types for the billing models are loose until `prisma generate` is re-run */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { adminDB } from '@loaders/prisma';
import { recordPayment, invoiceView } from '@/lib/billing/service';
import { sendBillingError, actorId, paymentView } from '@/lib/billing/http';

/** GET: invoice + payments for one subscription period. POST: record a manual payment. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const id = String(req.query.id || '');
  if (!id) return res.status(400).json({ status: false, message: 'Subscription id is required' });
  try {
    if (req.method === 'GET') {
      const sub = await (adminDB as any).gymSubscription.findUnique({
        where: { id },
        include: {
          gym: { select: { id: true, name: true, code: true } },
          plan: { select: { name: true } },
          payments: { orderBy: { paidAt: 'desc' }, include: { recordedBy: { select: { name: true } } } },
        },
      });
      if (!sub) return res.status(404).json({ status: false, message: 'Subscription not found' });
      return res.status(200).json({
        status: true,
        data: {
          subscription: {
            id: sub.id,
            gymId: sub.gymId,
            gymName: sub.gym.name,
            gymCode: sub.gym.code,
            planName: sub.plan.name,
            billingCycle: sub.billingCycle,
            status: sub.status,
            startDate: sub.startDate.toISOString(),
            renewalDate: sub.renewalDate.toISOString(),
            price: Number(sub.price),
            ...invoiceView(sub),
          },
          payments: sub.payments.map(paymentView),
        },
      });
    }
    if (req.method === 'POST') {
      const { amount, method, reference, paidAt, note } = req.body || {};
      const { payment, state } = await recordPayment({ subscriptionId: id, input: { amount, method, reference, paidAt, note }, actorAdminId: actorId(req) });
      return res.status(201).json({ status: true, message: `Payment recorded · ${payment.receiptNo}`, data: { payment: paymentView(payment), ...state } });
    }
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (error) {
    return sendBillingError(res, error, 'Failed to record payment');
  }
}

export default withSuperAdminAuth(handler);
