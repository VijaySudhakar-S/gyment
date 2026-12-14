/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma rows are read loosely here */
/**
 * Revenue numbers, one definition everywhere (Revenue page + dashboard):
 *  - Collected   = payments actually recorded (CAPTURED), by the day they were received.
 *  - MRR         = monthly rate of each gym's CURRENT period (active or in grace), one per gym.
 *                  Upgrade periods are invoiced net of credit, so their rate is the plan's list price.
 *  - Outstanding = unpaid balances on non-cancelled invoices.
 *  - Churn       = cancellations, not counting periods closed by an upgrade.
 */
import { adminDB } from '@/lib/db/prisma';
import { istDay } from './rules';
import { demoGymIds } from '@/lib/demo/ids';

const db = adminDB as any;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const UPGRADE_NOTE = 'Upgrade from ';
export const UPGRADED_TO_NOTE = 'Upgraded to ';

/** Monthly rate of one period. */
export function monthlyRate(p: { price: number; cycle: 'MONTHLY' | 'YEARLY'; notes?: string | null; listPrice?: number | null }): number {
  const isUpgrade = !!p.notes && p.notes.startsWith(UPGRADE_NOTE) && p.listPrice != null;
  const amount = isUpgrade ? Number(p.listPrice) : Number(p.price);
  return p.cycle === 'YEARLY' ? amount / 12 : amount;
}

/** Start of a calendar month in India, `offset` months from the current one. */
function istMonthStart(offset: number, now = new Date()) {
  const [y, m] = istDay(now).split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  return { at: new Date(`${d.toISOString().slice(0, 7)}-01T00:00:00+05:30`), label: MONTHS[d.getUTCMonth()] };
}

export async function revenueSnapshot(now = new Date()) {
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
  const sixMonthsAgo = istMonthStart(-5, now).at;

  // partners' demo gyms are not customers
  const demo = await demoGymIds();
  const notDemo = { gymId: { notIn: demo } };
  const [running, collectedAgg, unpaidAgg, recentPayments, cancelled30, new30, plans] = await Promise.all([
    db.gymSubscription.findMany({
      where: { status: { in: ['ACTIVE', 'PAST_DUE'] }, startDate: { lte: now }, ...notDemo },
      include: { plan: true },
      orderBy: { startDate: 'desc' },
    }),
    db.subscriptionPayment.aggregate({ where: { status: 'CAPTURED' }, _sum: { amount: true } }),
    db.gymSubscription.aggregate({
      where: { paymentStatus: { in: ['PENDING', 'PARTIAL'] }, status: { not: 'CANCELLED' }, ...notDemo },
      _sum: { price: true, amountPaid: true },
    }),
    db.subscriptionPayment.findMany({ where: { status: 'CAPTURED', paidAt: { gte: sixMonthsAgo } }, select: { amount: true, paidAt: true } }),
    db.gymSubscription.count({
      where: { status: 'CANCELLED', updatedAt: { gte: thirtyDaysAgo }, ...notDemo, OR: [{ notes: null }, { NOT: { notes: { contains: UPGRADED_TO_NOTE } } }] },
    }),
    db.gym.count({ where: { createdAt: { gte: thirtyDaysAgo }, id: { notIn: demo } } }),
    db.plan.findMany({ orderBy: [{ sortOrder: 'asc' }, { monthlyPrice: 'asc' }] }),
  ]);

  // One current period per gym (newest start wins)
  const current = new Map<string, any>();
  for (const s of running) if (!current.has(s.gymId)) current.set(s.gymId, s);

  let mrr = 0;
  const byPlan = new Map<string, { count: number; mrr: number }>();
  for (const s of current.values()) {
    const list = Number(s.billingCycle === 'YEARLY' ? s.plan.yearlyPrice : s.plan.monthlyPrice);
    const rate = monthlyRate({ price: Number(s.price), cycle: s.billingCycle, notes: s.notes, listPrice: list });
    if (rate <= 0) continue; // free / fully-discounted periods aren't recurring revenue
    mrr += rate;
    const b = byPlan.get(s.planId) ?? { count: 0, mrr: 0 };
    b.count += 1;
    b.mrr += rate;
    byPlan.set(s.planId, b);
  }
  const payingGyms = Array.from(byPlan.values()).reduce((a, b) => a + b.count, 0);

  // Collected per month (India calendar)
  const months = Array.from({ length: 6 }, (_, i) => istMonthStart(i - 5, now));
  const monthly = months.map((m, i) => {
    const end = i < 5 ? months[i + 1].at : new Date(8.64e15);
    const sum = recentPayments
      .filter((p: any) => new Date(p.paidAt) >= m.at && new Date(p.paidAt) < end)
      .reduce((a: number, p: any) => a + Number(p.amount), 0);
    return { label: m.label, start: m.at, collected: Math.round(sum * 100) / 100 };
  });

  return {
    mrr: Math.round(mrr),
    payingGyms,
    arpg: payingGyms ? Math.round(mrr / payingGyms) : 0,
    collectedAllTime: Number(collectedAgg._sum.amount ?? 0),
    collectedThisMonth: monthly[5].collected,
    outstanding: Math.max(0, Number(unpaidAgg._sum.price ?? 0) - Number(unpaidAgg._sum.amountPaid ?? 0)),
    cancelled30: cancelled30,
    newGyms30: new30,
    monthly,
    planBreakdown: plans.map((p: any) => ({
      planId: p.id,
      planName: p.name,
      price: Number(p.monthlyPrice),
      activeGymsCount: byPlan.get(p.id)?.count ?? 0,
      monthlyRevenue: Math.round(byPlan.get(p.id)?.mrr ?? 0),
    })),
  };
}
