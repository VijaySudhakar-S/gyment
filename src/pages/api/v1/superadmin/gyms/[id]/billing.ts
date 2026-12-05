/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types for the billing models are loose until `prisma generate` is re-run */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { adminDB } from '@loaders/prisma';
import { getBillingConfig, invoiceView } from '@/lib/billing/service';
import { billingFlag, istDay } from '@/lib/billing/rules';
import { sendBillingError, paymentView } from '@/lib/billing/http';

/** Billing history for one gym: every period (invoice) with its payments, plus totals. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  }
  try {
    const gymId = String(req.query.id || '');
    const gym = await adminDB.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true, code: true, status: true } });
    if (!gym) return res.status(404).json({ status: false, message: 'Gym not found' });
    const [subs, cfg] = await Promise.all([
      (adminDB as any).gymSubscription.findMany({
        where: { gymId },
        orderBy: { startDate: 'desc' },
        include: { plan: { select: { name: true } }, payments: { orderBy: { paidAt: 'desc' }, include: { recordedBy: { select: { name: true } } } } },
      }),
      getBillingConfig(),
    ]);
    const today = istDay(new Date());
    const live = subs.filter((s: any) => ['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(s.status));
    const latestEnd = Math.max(0, ...live.map((s: any) => new Date(s.renewalDate).getTime()));

    let collected = 0;
    let outstanding = 0;
    const invoices = subs.map((s: any) => {
      const inv = invoiceView(s);
      if (s.status !== 'CANCELLED') outstanding += inv.amountDue;
      collected += s.payments.filter((p: any) => p.status === 'CAPTURED').reduce((a: number, p: any) => a + Number(p.amount), 0);
      return {
        id: s.id,
        planId: s.planId,
        planName: s.plan.name,
        notes: s.notes ?? null,
        billingCycle: s.billingCycle,
        status: s.status,
        startDate: s.startDate.toISOString(),
        renewalDate: s.renewalDate.toISOString(),
        price: Number(s.price),
        ...inv,
        flag: billingFlag(
          { price: Number(s.price), paymentStatus: s.paymentStatus, status: s.status, renewalDate: s.renewalDate, dueDate: s.dueDate, startDate: s.startDate, hasNextPeriod: latestEnd > new Date(s.renewalDate).getTime() },
          today,
          cfg.dueSoonDays,
        ),
        payments: s.payments.map(paymentView),
      };
    });
    return res.status(200).json({
      status: true,
      data: { gym, invoices, totals: { collected: Math.round(collected * 100) / 100, outstanding: Math.round(outstanding * 100) / 100 }, config: cfg },
    });
  } catch (error) {
    return sendBillingError(res, error, 'Failed to load billing history');
  }
}

export default withSuperAdminAuth(handler);
