/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types for the billing models are loose until `prisma generate` is re-run */
import type { NextApiResponse } from 'next';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import { adminDB } from '@loaders/prisma';
import { getBillingConfig, invoiceView } from '@/lib/billing/service';
import { getSupportContact } from '@/lib/support/contact';
import { isTrialPeriod } from '@/lib/billing/trial';
import { addDays, daysBetween, istDay } from '@/lib/billing/rules';
import LoggerInstance from '@loaders/logger';

/**
 * Billing banner for the gym admin: what's owed, by when, and how to pay.
 * Works even when the subscription has expired (that's when it matters most).
 */
async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const { gymId } = req.user!;
    const [subs, cfg, gym, contact] = await Promise.all([
      (adminDB as any).gymSubscription.findMany({
        where: { gymId, status: { not: 'CANCELLED' } },
        orderBy: { startDate: 'desc' },
        take: 6,
        include: { plan: { select: { name: true } } },
      }),
      getBillingConfig(),
      adminDB.gym.findUnique({ where: { id: gymId }, select: { status: true } }),
      getSupportContact(),
    ]);
    const today = istDay(new Date());
    const live = subs.filter((s: any) => ['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(s.status));
    const current = live.find((s: any) => istDay(s.startDate) <= today) ?? live[0] ?? null;
    const hasNext = live.some((s: any) => current && s.id !== current.id && new Date(s.renewalDate) > new Date(current.renewalDate));
    const unpaid = subs
      .map((s: any) => ({ s, inv: invoiceView(s) }))
      .filter((x: any) => x.inv.amountDue > 0);
    const amountDue = unpaid.reduce((a: number, x: any) => a + x.inv.amountDue, 0);
    const oldestDue = unpaid.length ? unpaid.map((x: any) => istDay(x.s.dueDate ?? x.s.startDate)).sort()[0] : null;

    let state: 'OK' | 'DUE_SOON' | 'PAYMENT_DUE' | 'GRACE' | 'EXPIRED' = 'OK';
    let deadline: string | null = null;
    if (!current || gym?.status === 'SUSPENDED') {
      state = 'EXPIRED';
    } else if (current.status === 'PAST_DUE') {
      state = 'GRACE';
      const since = oldestDue && oldestDue < istDay(current.renewalDate) ? oldestDue : istDay(current.renewalDate);
      deadline = addDays(since, cfg.graceDays);
    } else if (amountDue > 0) {
      state = 'PAYMENT_DUE';
      deadline = oldestDue;
    } else if (!hasNext && daysBetween(today, istDay(current.renewalDate)) <= cfg.dueSoonDays) {
      state = 'DUE_SOON';
      deadline = istDay(current.renewalDate);
    }

    // Only the owner sees amounts and payment details; staff just see that action is needed
    const isOwner = req.user!.role === 'GYM_ADMIN';
    return res.status(200).json({
      status: true,
      data: {
        isOwner,
        state,
        planName: current?.plan?.name ?? subs[0]?.plan?.name ?? null,
        subscriptionStatus: current?.status ?? 'EXPIRED',
        isTrial: current?.status === 'TRIAL',
        // never paid: every period so far was a free trial (so an overdue one is "trial ended", not "payment overdue")
        wasTrial: subs.length > 0 && subs.every((s: any) => isTrialPeriod(s)),
        contact,
        renewalDate: current ? new Date(current.renewalDate).toISOString() : null,
        deadline,
        daysLeft: deadline ? daysBetween(today, deadline) : null,
        amountDue: isOwner ? Math.round(amountDue * 100) / 100 : null,
        invoiceNo: isOwner ? unpaid[0]?.s.invoiceNo ?? null : null,
        payTo: isOwner ? { upiId: cfg.upiId, payeeName: cfg.payeeName, bankDetails: cfg.bankDetails } : null,
      },
    });
  } catch (error) {
    LoggerInstance.error('Gym billing status error: %o', (error as Error)?.message || error);
    return res.status(500).json({ status: false, message: 'Failed to load billing status' });
  }
}

export default withGymAuth(handler);
