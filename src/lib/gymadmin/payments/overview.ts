/** Payments overview: right now, who to collect from, and money received in a period. */
import type { TenantPrismaClient } from '@/lib/db/prisma';
import type { MemberPayMethod } from '@/types/memberships';
import type { CollectItem, OverviewRange, PaymentsOverview } from '@/types/paymentsPage';
import { listDues, monthStart, name } from './service';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const r2 = (n: number) => Math.round(n * 100) / 100;


const METHOD_LABEL: Record<MemberPayMethod, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer' };

function overviewRange(range: OverviewRange, now: Date) {
  const today = dayStart(istDay(now));
  const tomorrow = new Date(today.getTime() + DAY);
  let from: Date, to: Date, label: string, previousLabel: string;
  if (range === '7d') { from = new Date(today.getTime() - 6 * DAY); to = tomorrow; label = 'the last 7 days'; previousLabel = 'the 7 days before'; }
  else if (range === '90d') { from = new Date(today.getTime() - 89 * DAY); to = tomorrow; label = 'the last 90 days'; previousLabel = 'the 90 days before'; }
  else if (range === 'last_month') { from = monthStart(now, 1); to = monthStart(now); label = 'last month'; previousLabel = 'the month before'; }
  else { from = monthStart(now); to = tomorrow; label = 'this month'; previousLabel = 'last month'; }
  const len = Math.round((to.getTime() - from.getTime()) / DAY);
  const prevFrom = range === 'month' || range === 'last_month' ? monthStart(from, 1) : new Date(from.getTime() - len * DAY);
  return { from, to, len, prevFrom, label, previousLabel };
}

export async function paymentsOverview(db: TenantPrismaClient, range: OverviewRange): Promise<PaymentsOverview> {
  const now = new Date();
  const mStart = monthStart(now);
  const lmStart = monthStart(now, 1);
  const in30 = new Date(now.getTime() + 30 * DAY);
  const ago30 = new Date(now.getTime() - 30 * DAY);
  const R = overviewRange(range, now);
  const done = { status: 'COMPLETED' as const };

  const today = dayStart(istDay(now));
  const [todayAgg, monthAgg, lmAgg, dues, running, lapsed, rows, prevRows] = await Promise.all([
    db.payment.aggregate({ where: { ...done, paymentDate: { gte: today } }, _sum: { amount: true }, _count: true }),
    db.payment.aggregate({ where: { ...done, paymentDate: { gte: mStart } }, _sum: { amount: true } }),
    db.payment.aggregate({ where: { ...done, paymentDate: { gte: lmStart, lt: new Date(lmStart.getTime() + (now.getTime() - mStart.getTime())) } }, _sum: { amount: true } }),
    listDues(db, ''),
    // plans ending in the next 30 days with nothing booked after them
    db.subscription.findMany({
      where: { status: { not: 'CANCELLED' }, startDate: { lte: now }, endDate: { gt: now, lte: in30 }, member: { status: { not: 'INACTIVE' } } },
      select: { id: true, memberId: true, endDate: true, plan: { select: { name: true, price: true } }, member: { select: { firstName: true, lastName: true, phone: true, subscriptions: { where: { status: { not: 'CANCELLED' }, endDate: { gt: in30 } }, select: { id: true }, take: 1 } } } },
      orderBy: { endDate: 'asc' },
    }),
    // ended in the last 30 days, no running or later plan
    db.subscription.findMany({
      where: { status: { not: 'CANCELLED' }, endDate: { gt: ago30, lte: now }, member: { status: { not: 'INACTIVE' }, subscriptions: { none: { status: { not: 'CANCELLED' }, endDate: { gt: now } } } } },
      select: { id: true, memberId: true, endDate: true, plan: { select: { name: true, price: true } }, member: { select: { firstName: true, lastName: true, phone: true } } },
      orderBy: { endDate: 'desc' },
    }),
    db.payment.findMany({
      where: { ...done, paymentDate: { gte: R.from, lt: R.to } },
      select: { amount: true, paymentDate: true, paymentMethod: true, memberId: true, subscription: { select: { plan: { select: { name: true } } } }, member: { select: { joinedDate: true } } },
    }),
    db.payment.findMany({ where: { ...done, paymentDate: { gte: R.prevFrom, lt: R.from } }, select: { amount: true, paymentDate: true } }),
  ]);
  const sold = await db.subscription.aggregate({ where: { status: { not: 'CANCELLED' }, createdAt: { gte: R.from, lt: R.to } }, _sum: { totalAmount: true, balanceAmount: true } });

  const renews = running.filter((s) => !s.member.subscriptions.length);
  const seenLapsed = new Set<string>();
  const lapsedOnce = lapsed.filter((s) => (seenLapsed.has(s.memberId) ? false : (seenLapsed.add(s.memberId), true)));

  const collect: CollectItem[] = [
    ...[...dues].sort((a, b) => b.balance - a.balance).map((d) => ({ key: `o-${d.periodId}`, kind: 'owes' as const, memberId: d.memberId, memberName: d.memberName, phone: d.phone, plan: d.plan.name, amount: d.balance, date: d.endDate, due: d })),
    ...renews.map((s) => ({ key: `r-${s.id}`, kind: 'renews' as const, memberId: s.memberId, memberName: name(s.member), phone: s.member.phone, plan: s.plan.name, amount: Number(s.plan.price), date: s.endDate.toISOString() })),
    ...lapsedOnce.map((s) => ({ key: `l-${s.id}`, kind: 'lapsed' as const, memberId: s.memberId, memberName: name(s.member), phone: s.member.phone, plan: s.plan.name, amount: Number(s.plan.price), date: s.endDate.toISOString() })),
  ];

  // daily buckets, previous period aligned by day index
  const trend = Array.from({ length: R.len }, (_, i) => {
    const d = new Date(R.from.getTime() + i * DAY + 12 * 3600_000);
    return { key: istDay(d), label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }), amount: 0, previous: 0 };
  });
  for (const p of rows) {
    const b = trend.find((t) => t.key === istDay(p.paymentDate));
    if (b) b.amount = r2(b.amount + Number(p.amount));
  }
  for (const p of prevRows) {
    const i = Math.floor((dayStart(istDay(p.paymentDate)).getTime() - R.prevFrom.getTime()) / DAY);
    if (trend[i]) trend[i].previous = r2(trend[i].previous + Number(p.amount));
  }

  const group = (key: (p: (typeof rows)[number]) => string) => {
    const m = new Map<string, number>();
    for (const p of rows) m.set(key(p), r2((m.get(key(p)) ?? 0) + Number(p.amount)));
    return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  };

  return {
    now: {
      today: r2(Number(todayAgg._sum.amount ?? 0)),
      todayCount: todayAgg._count,
      month: r2(Number(monthAgg._sum.amount ?? 0)),
      lastMonthSoFar: r2(Number(lmAgg._sum.amount ?? 0)),
      dues: r2(dues.reduce((a, d) => a + d.balance, 0)),
      duesMembers: new Set(dues.map((d) => d.memberId)).size,
      next30: r2(renews.reduce((a, s) => a + Number(s.plan.price), 0)),
      next30Count: renews.length,
    },
    collect,
    received: {
      label: R.label,
      previousLabel: R.previousLabel,
      total: r2(rows.reduce((a, p) => a + Number(p.amount), 0)),
      count: rows.length,
      previous: r2(prevRows.reduce((a, p) => a + Number(p.amount), 0)),
      billed: r2(Number(sold._sum.totalAmount ?? 0)),
      unpaid: r2(Number(sold._sum.balanceAmount ?? 0)),
      trend: trend.map(({ label, amount, previous }) => ({ label, amount, previous })),
      byPlan: group((p) => p.subscription?.plan.name ?? 'Other'),
      byMethod: group((p) => METHOD_LABEL[p.paymentMethod as MemberPayMethod] ?? p.paymentMethod),
      newVsRenewal: group((p) => (p.member.joinedDate >= R.from ? 'New members' : 'Existing members')),
    },
  };
}
