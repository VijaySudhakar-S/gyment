/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma rows read loosely */
/**
 * Revenue page data. Definitions:
 *  Received   = CAPTURED payments by the day the money arrived (paidAt)
 *  Billed     = invoices issued in the period (non-trial, not cancelled-unpaid)
 *  Collection = received ÷ billed
 *  Waived     = invoice balances written off in the period (trials excluded)
 *  Voided     = payments reversed in the period
 *  Projection = what should come in over the next 30 days (renewals due + pending invoices), with risk split out
 */
import { adminDB } from '@/lib/db/prisma';
import { UPGRADE_NOTE, revenueSnapshot } from '@/lib/billing/revenue';
import { buckets, pctChange, type ResolvedRange, type Window } from './range';

const db = adminDB as any;
const round = (n: number) => Math.round(n * 100) / 100;
const sum = (xs: any[], f: (x: any) => number) => xs.reduce((a, x) => a + f(x), 0);

type Kind = 'NEW' | 'RENEWAL' | 'UPGRADE';

async function periodMetrics(w: Window, firstSubIds: Set<string>) {
  const [payments, invoices, waived, voided] = await Promise.all([
    db.subscriptionPayment.findMany({
      where: { status: 'CAPTURED', paidAt: { gte: w.from, lt: w.to } },
      include: { subscription: { select: { id: true, gymId: true, notes: true, plan: { select: { id: true, name: true } }, gym: { select: { id: true, name: true, code: true } } } } },
      orderBy: { paidAt: 'desc' },
    }),
    db.gymSubscription.findMany({
      where: { createdAt: { gte: w.from, lt: w.to }, price: { gt: 0 }, OR: [{ waivedReason: null }, { waivedReason: { not: 'Free trial' } }] },
      select: { id: true, price: true, status: true, paymentStatus: true, amountPaid: true },
    }),
    db.gymSubscription.findMany({
      where: { waivedAt: { gte: w.from, lt: w.to }, paymentStatus: 'WAIVED', OR: [{ waivedReason: null }, { waivedReason: { not: 'Free trial' } }] },
      select: { price: true, amountPaid: true },
    }),
    db.subscriptionPayment.findMany({ where: { status: 'VOIDED', voidedAt: { gte: w.from, lt: w.to } }, select: { amount: true } }),
  ]);

  const kindOf = (p: any): Kind =>
    p.subscription?.notes?.startsWith(UPGRADE_NOTE) ? 'UPGRADE' : firstSubIds.has(p.subscription?.id) ? 'NEW' : 'RENEWAL';

  // A cancelled invoice only counts as billed for what was actually paid on it
  const billed = sum(invoices, (i) => (i.status === 'CANCELLED' ? Number(i.amountPaid) : Number(i.price)));
  const received = sum(payments, (p) => Number(p.amount));

  const byKind: Record<Kind, number> = { NEW: 0, RENEWAL: 0, UPGRADE: 0 };
  const byMethod = new Map<string, number>();
  const byPlan = new Map<string, { name: string; amount: number }>();
  const byGym = new Map<string, { gymId: string; name: string; code: string; amount: number; payments: number }>();
  for (const p of payments) {
    const a = Number(p.amount);
    byKind[kindOf(p)] += a;
    byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + a);
    const pl = p.subscription?.plan;
    if (pl) byPlan.set(pl.id, { name: pl.name, amount: (byPlan.get(pl.id)?.amount ?? 0) + a });
    const g = p.subscription?.gym;
    if (g) {
      const cur = byGym.get(g.id) ?? { gymId: g.id, name: g.name, code: g.code, amount: 0, payments: 0 };
      cur.amount += a;
      cur.payments += 1;
      byGym.set(g.id, cur);
    }
  }

  return {
    payments,
    received: round(received),
    paymentsCount: payments.length,
    payingGyms: byGym.size,
    billed: round(billed),
    invoicesCount: invoices.length,
    collectionRate: billed > 0 ? Math.round((received / billed) * 1000) / 10 : null,
    waived: round(sum(waived, (x) => Number(x.price) - Number(x.amountPaid))),
    voided: round(sum(voided, (x) => Number(x.amount))),
    byKind: { NEW: round(byKind.NEW), RENEWAL: round(byKind.RENEWAL), UPGRADE: round(byKind.UPGRADE) },
    byMethod: Array.from(byMethod, ([method, amount]) => ({ method, amount: round(amount) })).sort((a, b) => b.amount - a.amount),
    byPlan: Array.from(byPlan.values()).map((x) => ({ ...x, amount: round(x.amount) })).sort((a, b) => b.amount - a.amount),
    topGyms: Array.from(byGym.values()).map((x) => ({ ...x, amount: round(x.amount) })).sort((a, b) => b.amount - a.amount).slice(0, 8),
  };
}

/** Next 30 days: renewals due (at plan rate), invoices pending, risk. */
async function projection(now: Date) {
  const in30 = new Date(now.getTime() + 30 * 86_400_000);
  const [live, unpaid] = await Promise.all([
    db.gymSubscription.findMany({
      where: { status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] } },
      include: { plan: true, gym: { select: { id: true, name: true, code: true } } },
      orderBy: { renewalDate: 'desc' },
    }),
    db.gymSubscription.findMany({
      where: { paymentStatus: { in: ['PENDING', 'PARTIAL'] }, status: { not: 'CANCELLED' } },
      include: { gym: { select: { id: true, name: true, code: true } } },
    }),
  ]);

  // Latest live period per gym = what renews next
  const latest = new Map<string, any>();
  for (const s of live) if (!latest.has(s.gymId)) latest.set(s.gymId, s);

  const renewals: any[] = [];
  const trials: any[] = [];
  for (const s of latest.values()) {
    const end = new Date(s.renewalDate);
    if (end < now || end > in30) continue;
    const list = Number(s.billingCycle === 'YEARLY' ? s.plan.yearlyPrice : s.plan.monthlyPrice);
    const row = { gymId: s.gymId, gym: s.gym.name, code: s.gym.code, plan: s.plan.name, cycle: s.billingCycle, endsOn: end.toISOString() };
    if (s.status === 'TRIAL') trials.push({ ...row, amount: Number(s.plan.monthlyPrice) });
    else renewals.push({ ...row, amount: s.notes?.startsWith(UPGRADE_NOTE) ? list : Number(s.price) || list });
  }

  const pending: any[] = [];
  const overdue: any[] = [];
  for (const i of unpaid) {
    const due = Number(i.price) - Number(i.amountPaid);
    if (due <= 0) continue;
    const dueDate = new Date(i.dueDate ?? i.startDate);
    const row = { gymId: i.gymId, gym: i.gym.name, code: i.gym.code, invoiceNo: i.invoiceNo, amount: round(due), dueOn: dueDate.toISOString(), inGrace: i.status === 'PAST_DUE' };
    if (dueDate < now) overdue.push(row);
    else if (dueDate <= in30) pending.push(row);
  }

  const expectedRenewals = round(sum(renewals, (r) => r.amount));
  const pendingInvoices = round(sum(pending, (r) => r.amount));
  const atRisk = round(sum(overdue, (r) => r.amount));
  const trialPotential = round(sum(trials, (r) => r.amount));
  return {
    windowDays: 30,
    expected: round(expectedRenewals + pendingInvoices),
    expectedRenewals,
    pendingInvoices,
    atRisk,
    trialPotential,
    renewals: renewals.sort((a, b) => a.endsOn.localeCompare(b.endsOn)).slice(0, 10),
    pending: pending.sort((a, b) => a.dueOn.localeCompare(b.dueOn)).slice(0, 10),
    overdue: overdue.sort((a, b) => a.dueOn.localeCompare(b.dueOn)).slice(0, 10),
    trials: trials.sort((a, b) => a.endsOn.localeCompare(b.endsOn)).slice(0, 10),
  };
}

export async function revenueAnalytics(range: ResolvedRange, now = new Date()) {
  // Each gym's first paid period → its payments count as "new" revenue
  const firsts = await db.gymSubscription.findMany({
    where: { price: { gt: 0 }, OR: [{ waivedReason: null }, { waivedReason: { not: 'Free trial' } }] },
    select: { id: true, gymId: true, startDate: true },
    orderBy: { startDate: 'asc' },
  });
  const firstByGym = new Map<string, string>();
  for (const f of firsts) if (!firstByGym.has(f.gymId)) firstByGym.set(f.gymId, f.id);
  const firstSubIds = new Set(firstByGym.values());

  const [cur, prev, snap, proj] = await Promise.all([
    periodMetrics(range.current, firstSubIds),
    range.previous ? periodMetrics(range.previous, firstSubIds) : Promise.resolve(null),
    revenueSnapshot(now),
    projection(now),
  ]);

  // Trend: current buckets, with the previous period aligned bucket-by-bucket for overlay
  const curB = buckets(range.current, range.bucket);
  const prevB = range.previous ? buckets(range.previous, range.bucket) : [];
  const inB = (payments: any[], b: { start: Date; end: Date }) =>
    round(sum(payments.filter((p) => new Date(p.paidAt) >= b.start && new Date(p.paidAt) < b.end), (p) => Number(p.amount)));
  const trend = curB.map((b, i) => ({
    label: b.label,
    received: inB(cur.payments, b),
    previous: prev && prevB[i] ? inB(prev.payments, prevB[i]) : null,
  }));

  const kpi = (k: 'received' | 'billed' | 'paymentsCount' | 'payingGyms' | 'waived' | 'voided') => ({
    value: cur[k],
    previous: prev ? prev[k] : null,
    change: pctChange(cur[k], prev ? prev[k] : null),
  });

  return {
    range: {
      key: range.key,
      current: { from: range.current.from.toISOString(), to: range.current.to.toISOString(), label: range.current.label },
      previous: range.previous ? { from: range.previous.from.toISOString(), to: range.previous.to.toISOString(), label: range.previous.label } : null,
      bucket: range.bucket,
    },
    kpis: {
      received: kpi('received'),
      billed: kpi('billed'),
      collectionRate: {
        value: cur.collectionRate,
        previous: prev?.collectionRate ?? null,
        change: cur.collectionRate !== null && prev?.collectionRate != null ? Math.round((cur.collectionRate - prev.collectionRate) * 10) / 10 : null,
      },
      payments: kpi('paymentsCount'),
      payingGyms: kpi('payingGyms'),
      waived: kpi('waived'),
      voided: kpi('voided'),
    },
    mix: {
      byKind: cur.byKind,
      byKindPrevious: prev?.byKind ?? null,
      byMethod: cur.byMethod,
      byPlan: cur.byPlan,
    },
    topGyms: cur.topGyms,
    recentPayments: cur.payments.slice(0, 12).map((p: any) => ({
      id: p.id,
      receiptNo: p.receiptNo,
      amount: Number(p.amount),
      method: p.method,
      paidAt: new Date(p.paidAt).toISOString(),
      gym: p.subscription?.gym?.name ?? '',
      gymId: p.subscription?.gym?.id ?? null,
      plan: p.subscription?.plan?.name ?? '',
    })),
    trend,
    snapshot: {
      mrr: snap.mrr,
      arr: snap.mrr * 12,
      payingGyms: snap.payingGyms,
      arpg: snap.arpg,
      outstanding: round(snap.outstanding),
      collectedAllTime: round(snap.collectedAllTime),
      planBreakdown: snap.planBreakdown,
    },
    projection: proj,
  };
}

