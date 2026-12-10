/**
 * Payments page: summary numbers, the received list (filters + totals for the same filters)
 * and the dues list. All days are India calendar days.
 */
import type { Prisma } from '@tenantDB/index';
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { pageMeta } from '@/lib/gymadmin/http';
import type { MemberPayMethod } from '@/types/memberships';
import type { DueList, PaymentList, PaymentRange, PaymentSummary } from '@/types/paymentsPage';

const DAY = 86_400_000;
const METHODS: MemberPayMethod[] = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'];
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const r2 = (n: number) => Math.round(n * 100) / 100;
const emptyMethods = () => ({ CASH: 0, UPI: 0, CARD: 0, BANK_TRANSFER: 0 }) as Record<MemberPayMethod, number>;
export const name = (m: { firstName: string; lastName: string }) => `${m.firstName} ${m.lastName}`.trim();

export function monthStart(d: Date, back = 0) {
  const [y, m] = istDay(d).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 - back, 1));
  return dayStart(dt.toISOString().slice(0, 10));
}

export function rangeWhere(range: PaymentRange, now = new Date(), custom?: { from?: string; to?: string }): Prisma.DateTimeFilter | undefined {
  const today = dayStart(istDay(now));
  const ok = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
  switch (range) {
    case 'today': return { gte: today };
    case 'yesterday': return { gte: new Date(today.getTime() - DAY), lt: today };
    case 'week': {
      const dow = (new Date(`${istDay(now)}T12:00:00+05:30`).getUTCDay() + 6) % 7;
      return { gte: new Date(today.getTime() - dow * DAY) };
    }
    case 'custom': {
      if (!ok(custom?.from)) return undefined;
      const to = ok(custom?.to) ? custom!.to! : custom!.from!;
      return { gte: dayStart(custom!.from!), lt: new Date(dayStart(to).getTime() + DAY) };
    }
    case '7d': return { gte: new Date(today.getTime() - 6 * DAY) };
    case 'month': return { gte: monthStart(now) };
    case 'last_month': return { gte: monthStart(now, 1), lt: monthStart(now) };
    case '90d': return { gte: new Date(today.getTime() - 89 * DAY) };
    default: return undefined;
  }
}

/** `by` = only payments this staff member recorded (front desk without "see all payments"). */
export async function paymentSummary(db: TenantPrismaClient, by?: string): Promise<PaymentSummary> {
  const now = new Date();
  const today = dayStart(istDay(now));
  const mStart = monthStart(now);
  const lmStart = monthStart(now, 1);
  const elapsed = now.getTime() - mStart.getTime();
  const done = { status: 'COMPLETED' as const, ...(by ? { recordedByUserId: by } : {}) };
  const since14 = new Date(today.getTime() - 13 * DAY);
  const [t, m, lm, byMethod, recent, dues, todayBy] = await Promise.all([
    db.payment.aggregate({ where: { ...done, paymentDate: { gte: today } }, _sum: { amount: true }, _count: true }),
    db.payment.aggregate({ where: { ...done, paymentDate: { gte: mStart } }, _sum: { amount: true }, _count: true }),
    db.payment.aggregate({ where: { ...done, paymentDate: { gte: lmStart, lt: new Date(lmStart.getTime() + elapsed) } }, _sum: { amount: true } }),
    db.payment.groupBy({ by: ['paymentMethod'], where: { ...done, paymentDate: { gte: mStart } }, _sum: { amount: true } }),
    db.payment.findMany({ where: { ...done, paymentDate: { gte: since14 } }, select: { amount: true, paymentDate: true } }),
    db.subscription.findMany({ where: { status: { not: 'CANCELLED' }, balanceAmount: { gt: 0 } }, select: { memberId: true, balanceAmount: true } }),
    db.payment.groupBy({ by: ['paymentMethod'], where: { ...done, paymentDate: { gte: today } }, _sum: { amount: true } }),
  ]);
  const tMethods = emptyMethods();
  for (const g of todayBy) tMethods[g.paymentMethod as MemberPayMethod] = r2(Number(g._sum.amount ?? 0));
  const methods = emptyMethods();
  for (const g of byMethod) methods[g.paymentMethod as MemberPayMethod] = r2(Number(g._sum.amount ?? 0));
  const days = Array.from({ length: 14 }, (_, i) => ({ date: istDay(new Date(since14.getTime() + i * DAY + 12 * 3600_000)), amount: 0 }));
  for (const p of recent) {
    const d = days.find((x) => x.date === istDay(p.paymentDate));
    if (d) d.amount = r2(d.amount + Number(p.amount));
  }
  return {
    today: { amount: r2(Number(t._sum.amount ?? 0)), count: t._count, byMethod: tMethods },
    month: { amount: r2(Number(m._sum.amount ?? 0)), count: m._count, lastMonthSoFar: r2(Number(lm._sum.amount ?? 0)) },
    dues: { amount: r2(dues.reduce((a, s) => a + Number(s.balanceAmount), 0)), members: new Set(dues.map((s) => s.memberId)).size },
    methods,
    days,
    scope: by ? 'mine' : 'all',
  };
}

export async function listPayments(
  db: TenantPrismaClient,
  q: { page: number; pageSize: number; search: string; range: PaymentRange; method: MemberPayMethod | 'all'; from?: string; to?: string; by?: string },
): Promise<PaymentList> {
  const where: Prisma.PaymentWhereInput = { status: 'COMPLETED', ...(q.by ? { recordedByUserId: q.by } : {}) };
  const r = rangeWhere(q.by ? 'today' : q.range, new Date(), { from: q.from, to: q.to });
  if (r) where.paymentDate = r;
  if (q.method !== 'all') where.paymentMethod = q.method;
  if (q.search) {
    const t = q.search;
    const digits = t.replace(/\D/g, '');
    where.OR = [
      { invoiceNumber: { contains: t, mode: 'insensitive' } },
      { transactionRef: { contains: t, mode: 'insensitive' } },
      { member: { firstName: { contains: t, mode: 'insensitive' } } },
      { member: { lastName: { contains: t, mode: 'insensitive' } } },
      { member: { memberCode: { contains: t, mode: 'insensitive' } } },
      ...(digits.length >= 3 ? [{ member: { phone: { contains: digits } } }] : []),
    ];
  }
  const [total, sum, groups] = await Promise.all([
    db.payment.count({ where }),
    db.payment.aggregate({ where, _sum: { amount: true } }),
    db.payment.groupBy({ by: ['paymentMethod'], where, _sum: { amount: true } }),
  ]);
  const meta = pageMeta(total, q.page, q.pageSize);
  const rows = await db.payment.findMany({
    where,
    orderBy: { paymentDate: 'desc' },
    skip: (meta.page - 1) * meta.pageSize,
    take: meta.pageSize,
    select: {
      id: true, invoiceNumber: true, amount: true, paymentMethod: true, transactionRef: true, notes: true, paymentDate: true, memberId: true,
      member: { select: { firstName: true, lastName: true, memberCode: true, phone: true } },
      subscription: { select: { plan: { select: { name: true } } } },
    },
  });
  const byMethod = emptyMethods();
  for (const g of groups) byMethod[g.paymentMethod as MemberPayMethod] = r2(Number(g._sum.amount ?? 0));
  return {
    ...meta,
    items: rows.map((p) => ({
      id: p.id,
      invoiceNumber: p.invoiceNumber,
      memberId: p.memberId,
      memberName: name(p.member),
      memberCode: p.member.memberCode,
      phone: p.member.phone,
      plan: p.subscription?.plan.name ?? null,
      amount: Number(p.amount),
      method: p.paymentMethod as MemberPayMethod,
      reference: p.transactionRef,
      note: p.notes,
      paidAt: p.paymentDate.toISOString(),
    })),
    counts: { amount: r2(Number(sum._sum.amount ?? 0)), byMethod },
  };
}

/** Periods with money still owed, paged; plans that already ended (overdue) come first. */
export async function listDues(db: TenantPrismaClient, q: { page: number; pageSize: number; search: string }): Promise<DueList> {
  const now = new Date();
  const t = q.search;
  const where: Prisma.SubscriptionWhereInput = {
    status: { not: 'CANCELLED' },
    balanceAmount: { gt: 0 },
    ...(t ? { member: { OR: [{ firstName: { contains: t, mode: 'insensitive' } }, { lastName: { contains: t, mode: 'insensitive' } }, { memberCode: { contains: t, mode: 'insensitive' } }, { phone: { contains: t } }] } } : {}),
  };
  const total = await db.subscription.count({ where });
  const meta = pageMeta(total, q.page, q.pageSize);
  const rows = await db.subscription.findMany({
    where,
    orderBy: [{ endDate: 'asc' }, { balanceAmount: 'desc' }],
    skip: (meta.page - 1) * meta.pageSize,
    take: meta.pageSize,
    select: {
      id: true, startDate: true, endDate: true, totalAmount: true, paidAmount: true, balanceAmount: true, memberId: true,
      plan: { select: { id: true, name: true, durationMonths: true } },
      member: { select: { firstName: true, lastName: true, memberCode: true, phone: true } },
    },
  });
  const items = rows.map((s) => ({
    periodId: s.id,
    memberId: s.memberId,
    memberName: name(s.member),
    memberCode: s.member.memberCode,
    phone: s.member.phone,
    plan: s.plan,
    startDate: s.startDate.toISOString(),
    endDate: s.endDate.toISOString(),
    total: Number(s.totalAmount),
    paid: Number(s.paidAmount),
    balance: Number(s.balanceAmount),
    overdue: s.endDate <= now,
  }));
  return { ...meta, items, counts: { all: total } };
}

export const isMethod = (v: unknown): v is MemberPayMethod => METHODS.includes(v as MemberPayMethod);

