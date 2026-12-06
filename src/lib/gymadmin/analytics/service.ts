/**
 * Gym-admin analytics, computed from the gym's own members, plans, payments and check-ins.
 * Each level is only computed when the plan includes it (the route passes the level in).
 * All days are India calendar days.
 */
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { analyticsAtLeast, type AnalyticsLevel } from '@/constants/planFeatures';
import { getRules } from '@/lib/gymadmin/settings/service';
import type { AdvancedAnalytics, AnalyticsRange, BasicAnalytics, CohortRow, GymAnalytics, StandardAnalytics } from '@/types/analyticsGym';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const fullName = (m: { firstName: string; lastName: string }) => `${m.firstName} ${m.lastName}`.trim();
const METHOD: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer' };
const LIVE = { status: { not: 'CANCELLED' as const } };
const okDay = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(dayStart(v).getTime());

function monthStart(d: Date, back = 0) {
  const [y, m] = istDay(d).split('-').map(Number);
  return dayStart(new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10));
}
const monthLabel = (d: Date) => d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' });
const fmtDay = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

export function resolveRange(range: AnalyticsRange, q: { from?: string; to?: string; cfrom?: string; cto?: string }, now = new Date()) {
  const tomorrow = new Date(dayStart(istDay(now)).getTime() + DAY);
  let from: Date, to: Date, label: string;
  if (range === '7d' || range === '28d') { const n = range === '7d' ? 7 : 28; to = tomorrow; from = new Date(to.getTime() - n * DAY); label = `Last ${n} days`; }
  else if (range === 'last_month') { from = monthStart(now, 1); to = monthStart(now); label = monthLabel(from); }
  else if (range === '3m') { from = monthStart(now, 2); to = tomorrow; label = 'Last 3 months'; }
  else if (range === 'custom' && okDay(q.from)) {
    from = dayStart(q.from!);
    to = new Date(dayStart(okDay(q.to) ? q.to! : q.from!).getTime() + DAY);
    if (to <= from) to = new Date(from.getTime() + DAY);
    label = `${fmtDay(from)} – ${fmtDay(new Date(to.getTime() - DAY))}`;
  } else { from = monthStart(now); to = tomorrow; label = 'This month'; }
  // compare period: given (Advanced) or the same length just before
  let cFrom: Date, cTo: Date;
  if (okDay(q.cfrom)) {
    cFrom = dayStart(q.cfrom!);
    cTo = new Date(dayStart(okDay(q.cto) ? q.cto! : q.cfrom!).getTime() + DAY);
  } else if (range === 'month' || range === 'last_month') {
    cFrom = monthStart(from, 1);
    cTo = new Date(cFrom.getTime() + (to.getTime() - from.getTime()));
  } else {
    cTo = from;
    cFrom = new Date(from.getTime() - (to.getTime() - from.getTime()));
  }
  const compareLabel = `${fmtDay(cFrom)} – ${fmtDay(new Date(cTo.getTime() - DAY))}`;
  return { from, to, label, cFrom, cTo, compareLabel };
}

type R = ReturnType<typeof resolveRange>;

/* ───────── Basic ───────── */

async function kpisFor(db: TenantPrismaClient, from: Date, to: Date) {
  const at = to.getTime() > Date.now() ? new Date() : new Date(to.getTime() - 1);
  const [active, joins, paid, checkins] = await Promise.all([
    db.member.count({ where: { status: { not: 'INACTIVE' }, subscriptions: { some: { ...LIVE, startDate: { lte: at }, endDate: { gt: at } } } } }),
    db.member.count({ where: { joinedDate: { gte: from, lt: to } } }),
    db.payment.aggregate({ where: { status: 'COMPLETED', paymentDate: { gte: from, lt: to } }, _sum: { amount: true } }),
    db.attendance.count({ where: { checkIn: { gte: from, lt: to } } }),
  ]);
  const days = Math.max(1, Math.round((Math.min(to.getTime(), Date.now()) - from.getTime()) / DAY));
  return { active, joins, collected: r2(Number(paid._sum.amount ?? 0)), checkins, avgPerDay: Math.round((checkins / days) * 10) / 10 };
}

export type AnalyticsPart = 'all' | 'period' | 'static';
const ZERO = { active: 0, joins: 0, collected: 0, checkins: 0, avgPerDay: 0 };

/** `period` = only what the filter changes (fast); `static` = lists and charts that don't depend on it. */
async function basic(db: TenantPrismaClient, r: R, part: AnalyticsPart = 'all'): Promise<BasicAnalytics> {
  const wantPeriod = part !== 'static';
  const wantStatic = part !== 'period';
  const now = new Date();
  const today = dayStart(istDay(now));
  const rules = await getRules(db);
  const in7 = new Date(today.getTime() + (rules.reminderDays + 1) * DAY);
  const away7 = new Date(today.getTime() - (rules.awayDays - 1) * DAY);
  const sixFrom = monthStart(now, 5);
  const [cur, prev, sixPay, dues, ending, away] = await Promise.all([
    wantPeriod ? kpisFor(db, r.from, r.to) : Promise.resolve(ZERO),
    wantPeriod ? kpisFor(db, r.cFrom, r.cTo) : Promise.resolve(ZERO),
    !wantStatic ? Promise.resolve([]) : db.payment.findMany({ where: { status: 'COMPLETED', paymentDate: { gte: sixFrom } }, select: { amount: true, paymentDate: true } }),
    !wantStatic ? Promise.resolve([]) : db.subscription.findMany({ where: { ...LIVE, balanceAmount: { gt: 0 } }, orderBy: { balanceAmount: 'desc' }, select: { memberId: true, balanceAmount: true, startDate: true, endDate: true, plan: { select: { name: true } }, member: { select: { firstName: true, lastName: true, phone: true } } } }),
    !wantStatic ? Promise.resolve([]) : db.subscription.findMany({
      where: { ...LIVE, startDate: { lte: now }, endDate: { gt: now, lte: in7 }, member: { status: { not: 'INACTIVE' }, subscriptions: { none: { ...LIVE, endDate: { gt: in7 } } } } },
      orderBy: { endDate: 'asc' },
      select: { memberId: true, startDate: true, endDate: true, plan: { select: { name: true } }, member: { select: { firstName: true, lastName: true, phone: true } } },
    }),
    !wantStatic ? Promise.resolve([]) : db.member.findMany({
      where: { status: { not: 'INACTIVE' }, subscriptions: { some: { ...LIVE, startDate: { lte: away7 }, endDate: { gt: now } } }, attendances: { none: { checkIn: { gte: away7 } } }, freezes: { none: { startDate: { lte: today }, endDate: { gte: today } } } },
      select: { id: true, firstName: true, lastName: true, phone: true, attendances: { orderBy: { checkIn: 'desc' }, take: 1, select: { checkIn: true } }, subscriptions: { where: { ...LIVE, startDate: { lte: now }, endDate: { gt: now } }, take: 1, select: { startDate: true, endDate: true, plan: { select: { name: true } } } } },
    }),
  ]);
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const start = monthStart(now, 5 - i);
    return { key: istDay(start).slice(0, 7), label: monthLabel(start), amount: 0 };
  });
  for (const p of sixPay) {
    const m = monthly.find((x) => x.key === istDay(p.paymentDate).slice(0, 7));
    if (m) m.amount = r2(m.amount + Number(p.amount));
  }
  const owed = new Map<string, { name: string; phone: string; amount: number; plan: string; startDate: string; endDate: string }>();
  for (const d of dues) {
    const o = owed.get(d.memberId) ?? { name: fullName(d.member), phone: d.member.phone, amount: 0, plan: d.plan.name, startDate: d.startDate.toISOString(), endDate: d.endDate.toISOString() };
    o.amount = r2(o.amount + Number(d.balanceAmount));
    owed.set(d.memberId, o);
  }
  const owedList = [...owed.entries()].sort((x, y) => y[1].amount - x[1].amount);
  const duesTotal = r2(owedList.reduce((a2, [, o]) => a2 + o.amount, 0));
  const awaySorted = away
    .map((m) => ({ m, last: m.attendances[0]?.checkIn }))
    .sort((x, y) => (x.last?.getTime() ?? 0) - (y.last?.getTime() ?? 0));

  return {
    kpis: {
      activeMembers: { value: cur.active, previous: prev.active },
      newJoins: { value: cur.joins, previous: prev.joins },
      collected: { value: cur.collected, previous: prev.collected },
      checkins: { value: cur.checkins, previous: prev.checkins },
      avgPerDay: { value: cur.avgPerDay, previous: prev.avgPerDay },
      dues: { value: duesTotal },
    },
    monthly: monthly.map(({ label, amount }) => ({ label, amount })),
    attention: {
      reminderDays: rules.reminderDays,
      awayDays: rules.awayDays,
      endingSoon: { total: ending.length, people: ending.slice(0, 5).map((s2) => ({ id: s2.memberId, name: fullName(s2.member), phone: s2.member.phone, plan: s2.plan.name, startDate: s2.startDate.toISOString(), endDate: s2.endDate.toISOString() })) },
      owes: { total: owedList.length, amount: duesTotal, people: owedList.slice(0, 5).map(([id, o]) => ({ id, name: o.name, phone: o.phone, plan: o.plan, startDate: o.startDate, endDate: o.endDate, amount: o.amount })) },
      away: {
        total: away.length,
        people: awaySorted.slice(0, 5).map(({ m, last }) => ({ id: m.id, name: fullName(m), phone: m.phone, plan: m.subscriptions[0]?.plan.name ?? 'membership', startDate: m.subscriptions[0]?.startDate.toISOString() ?? null, endDate: m.subscriptions[0]?.endDate.toISOString() ?? null, lastVisit: last?.toISOString() ?? null })),
      },
    },
  };
}

/* ───────── Standard ───────── */

async function standard(db: TenantPrismaClient, r: R): Promise<StandardAnalytics> {
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * DAY);
  const endCap = r.to.getTime() > now.getTime() ? now : r.to;
  const [pays, prevSum, ended, visits, distinct, ending] = await Promise.all([
    db.payment.findMany({ where: { status: 'COMPLETED', paymentDate: { gte: r.from, lt: r.to } }, select: { amount: true, paymentMethod: true, subscription: { select: { plan: { select: { name: true } } } } } }),
    db.payment.aggregate({ where: { status: 'COMPLETED', paymentDate: { gte: r.cFrom, lt: r.cTo } }, _sum: { amount: true } }),
    // plans that ended in the period (already over)
    db.subscription.findMany({
      where: { ...LIVE, endDate: { gte: r.from, lt: endCap } },
      select: { id: true, memberId: true, endDate: true, plan: { select: { name: true } }, member: { select: { firstName: true, lastName: true, phone: true, subscriptions: { where: LIVE, select: { id: true, startDate: true, endDate: true } } } } },
    }),
    db.attendance.findMany({ where: { checkIn: { gte: r.from, lt: r.to } }, select: { checkIn: true } }),
    db.attendance.groupBy({ by: ['memberId'], where: { checkIn: { gte: r.from, lt: r.to } } }),
    db.subscription.findMany({
      where: { ...LIVE, startDate: { lte: now }, endDate: { gt: now, lte: in30 }, member: { status: { not: 'INACTIVE' } } },
      select: { endDate: true, plan: { select: { price: true } }, member: { select: { subscriptions: { where: { ...LIVE, endDate: { gt: in30 } }, select: { id: true }, take: 1 } } } },
    }),
  ]);

  const group = (key: (p: (typeof pays)[number]) => string) => {
    const m = new Map<string, number>();
    for (const p of pays) m.set(key(p), r2((m.get(key(p)) ?? 0) + Number(p.amount)));
    return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  };

  // renewed = the member has another plan starting within 7 days before/after this one ended
  let renewed = 0;
  const lapsed: StandardAnalytics['renewals']['lapsed'] = [];
  const seen = new Set<string>();
  for (const s of ended) {
    if (seen.has(s.memberId)) continue;
    seen.add(s.memberId);
    const next = s.member.subscriptions.some((o) => o.id !== s.id && o.startDate.getTime() >= s.endDate.getTime() - 7 * DAY && o.endDate > s.endDate);
    if (next) renewed++;
    else lapsed.push({ id: s.memberId, name: fullName(s.member), phone: s.member.phone, plan: s.plan.name, endedOn: s.endDate.toISOString() });
  }

  // 7 × 24 heatmap, Monday first
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  for (const v of visits) {
    const parts = new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).formatToParts(v.checkIn);
    const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.find((p) => p.type === 'weekday')!.value);
    const h = Number(parts.find((p) => p.type === 'hour')!.value) % 24;
    if (wd >= 0) heat[wd][h]++;
  }
  let best = { d: -1, h: -1, n: 0 };
  heat.forEach((row, d) => row.forEach((n, h) => n > best.n && (best = { d, h, n })));
  const hr = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;

  const open = ending.filter((s) => !s.member.subscriptions.length);
  return {
    money: { total: r2(pays.reduce((a, p) => a + Number(p.amount), 0)), previous: r2(Number(prevSum._sum.amount ?? 0)), previousLabel: r.compareLabel, byPlan: group((p) => p.subscription?.plan.name ?? 'Other'), byMethod: group((p) => METHOD[p.paymentMethod] ?? p.paymentMethod) },
    renewals: { ended: seen.size, renewed, rate: pct(renewed, seen.size), lapsed: lapsed.sort((a, b) => (a.endedOn < b.endedOn ? 1 : -1)) },
    attendance: {
      heatmap: heat,
      avgVisitsPerMember: distinct.length ? Math.round((visits.length / distinct.length) * 10) / 10 : 0,
      busiest: best.n ? `${['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'][best.d]}, ${hr(best.h)} – ${hr((best.h + 1) % 24)}` : null,
    },
    upcoming: { count: open.length, expected: r2(open.reduce((a, s) => a + Number(s.plan.price), 0)) },
  };
}

/* ───────── Advanced ───────── */

async function advanced(db: TenantPrismaClient): Promise<AdvancedAnalytics> {
  const now = new Date();
  const today = dayStart(istDay(now));
  const d14 = new Date(today.getTime() - 13 * DAY);
  const d28 = new Date(today.getTime() - 27 * DAY);
  const d30 = new Date(today.getTime() - 29 * DAY);
  const d90 = new Date(today.getTime() - 89 * DAY);
  const cohortFrom = monthStart(now, 5);

  const [runningMembers, joiners, payAgg, payers, subs, trainers] = await Promise.all([
    db.member.findMany({
      where: { status: { not: 'INACTIVE' }, subscriptions: { some: { ...LIVE, startDate: { lte: d28 }, endDate: { gt: now } } }, freezes: { none: { startDate: { lte: today }, endDate: { gte: d14 } } } },
      select: { id: true, firstName: true, lastName: true, phone: true, attendances: { where: { checkIn: { gte: d28 } }, select: { checkIn: true }, orderBy: { checkIn: 'desc' } }, subscriptions: { where: { ...LIVE, startDate: { lte: now }, endDate: { gt: now } }, take: 1, select: { plan: { select: { name: true } } } } },
    }),
    db.member.findMany({ where: { joinedDate: { gte: cohortFrom } }, select: { joinedDate: true, subscriptions: { where: LIVE, select: { startDate: true, endDate: true } } } }),
    db.payment.aggregate({ where: { status: 'COMPLETED' }, _sum: { amount: true } }),
    db.payment.groupBy({ by: ['memberId'], where: { status: 'COMPLETED' } }),
    db.subscription.findMany({ where: LIVE, select: { memberId: true, startDate: true, endDate: true } }),
    db.trainer.findMany({
      where: { status: { not: 'INACTIVE' } },
      select: {
        id: true,
        name: true,
        assignedMembers: {
          where: { status: { not: 'INACTIVE' } },
          select: { id: true, attendances: { where: { checkIn: { gte: d30 } }, select: { id: true } }, subscriptions: { where: LIVE, select: { id: true, startDate: true, endDate: true } } },
        },
      },
    }),
  ]);

  // at risk: came regularly 15–28 days ago, much less in the last 14
  const atRisk = runningMembers
    .map((m) => {
      const recent = m.attendances.filter((a) => a.checkIn >= d14).length;
      const before = m.attendances.length - recent;
      return { m, recent, before };
    })
    .filter((x) => x.before >= 3 && x.recent <= Math.floor(x.before * 0.4))
    .sort((a, b) => b.before - b.recent - (a.before - a.recent))
    .slice(0, 20)
    .map(({ m, recent, before }) => ({ id: m.id, name: fullName(m), phone: m.phone, plan: m.subscriptions[0]?.plan.name ?? '—', before, recent, lastVisit: m.attendances[0]?.checkIn.toISOString() ?? null }));

  // cohorts by join month
  const cohorts: CohortRow[] = Array.from({ length: 6 }, (_, i) => {
    const start = monthStart(now, 5 - i);
    const end = i === 5 ? new Date(now.getTime() + DAY) : monthStart(now, 4 - i);
    const group = joiners.filter((j) => j.joinedDate >= start && j.joinedDate < end);
    // only members who have been with us long enough to be measured at that mark
    const at = (months: number) => {
      const due = group.filter((j) => j.joinedDate.getTime() + months * 30 * DAY <= now.getTime());
      if (!due.length) return null;
      const still = due.filter((j) => {
        const t = new Date(j.joinedDate.getTime() + months * 30 * DAY);
        return j.subscriptions.some((s) => s.startDate <= t && s.endDate > t);
      }).length;
      return pct(still, due.length);
    };
    const activeNow = group.filter((j) => j.subscriptions.some((s) => s.startDate <= now && s.endDate > now)).length;
    return { label: monthLabel(start), joined: group.length, activeNow, m1: group.length ? at(1) : null, m3: group.length ? at(3) : null, m6: group.length ? at(6) : null };
  });

  // value
  const perMember = new Map<string, number>();
  for (const s of subs) perMember.set(s.memberId, (perMember.get(s.memberId) ?? 0) + Math.max(0, Math.min(s.endDate.getTime(), now.getTime()) - s.startDate.getTime()));
  const months = [...perMember.values()].map((ms) => ms / (30 * DAY));

  // trainers
  const trainerRows = trainers.map((t) => {
    const members = t.assignedMembers.length;
    const visits = t.assignedMembers.reduce((a, m) => a + m.attendances.length, 0);
    let ended = 0, renewed = 0;
    for (const m of t.assignedMembers) {
      for (const s of m.subscriptions) {
        if (s.endDate < d90 || s.endDate > now) continue;
        ended++;
        if (m.subscriptions.some((o) => o.id !== s.id && o.startDate.getTime() >= s.endDate.getTime() - 7 * DAY && o.endDate > s.endDate)) renewed++;
      }
    }
    return { id: t.id, name: t.name, members, visitsPerMember: members ? Math.round((visits / members) * 10) / 10 : 0, renewalRate: pct(renewed, ended) };
  });

  return {
    atRisk,
    cohorts,
    value: {
      avgPaid: payers.length ? r2(Number(payAgg._sum.amount ?? 0) / payers.length) : 0,
      avgMonths: months.length ? Math.round((months.reduce((a, b) => a + b, 0) / months.length) * 10) / 10 : 0,
      payingMembers: payers.length,
    },
    trainers: trainerRows.sort((a, b) => b.members - a.members),
  };
}

export async function gymAnalytics(db: TenantPrismaClient, level: AnalyticsLevel, range: AnalyticsRange, q: { from?: string; to?: string; cfrom?: string; cto?: string }, part: AnalyticsPart = 'all'): Promise<GymAnalytics> {
  const isStd = analyticsAtLeast(level, 'moderate');
  const isAdv = analyticsAtLeast(level, 'advanced');
  const r = resolveRange(range, isAdv ? q : { from: q.from, to: q.to });
  const [b, s, a] = await Promise.all([basic(db, r, part), isStd && part !== 'static' ? standard(db, r) : Promise.resolve(null), isAdv && part !== 'period' ? advanced(db) : Promise.resolve(null)]);
  return { level, range: { from: istDay(r.from), to: istDay(new Date(r.to.getTime() - DAY)), label: r.label, compareLabel: r.compareLabel }, basic: b, standard: s, advanced: a };
}

/* ───────── CSV export (Standard and above) ───────── */

const csv = (rows: (string | number | null)[][]) => rows.map((r) => r.map((c) => (c == null ? '' : /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(',')).join('\n');

export async function exportCsv(db: TenantPrismaClient, type: 'members' | 'payments' | 'checkins', range: AnalyticsRange, q: { from?: string; to?: string }) {
  const r = resolveRange(range, q);
  if (type === 'payments') {
    const rows = await db.payment.findMany({ where: { status: 'COMPLETED', paymentDate: { gte: r.from, lt: r.to } }, orderBy: { paymentDate: 'asc' }, select: { invoiceNumber: true, paymentDate: true, amount: true, paymentMethod: true, transactionRef: true, member: { select: { memberCode: true, firstName: true, lastName: true, phone: true } }, subscription: { select: { plan: { select: { name: true } } } } } });
    return csv([['Receipt', 'Date', 'Member code', 'Member', 'Mobile', 'Plan', 'Method', 'Reference', 'Amount'], ...rows.map((p) => [p.invoiceNumber, istDay(p.paymentDate), p.member.memberCode, fullName(p.member), p.member.phone, p.subscription?.plan.name ?? '', METHOD[p.paymentMethod] ?? p.paymentMethod, p.transactionRef, Number(p.amount)])]);
  }
  if (type === 'checkins') {
    const rows = await db.attendance.findMany({ where: { checkIn: { gte: r.from, lt: r.to } }, orderBy: { checkIn: 'asc' }, select: { checkIn: true, method: true, member: { select: { memberCode: true, firstName: true, lastName: true } } } });
    return csv([['Date', 'Time', 'Member code', 'Member', 'How'], ...rows.map((a) => [istDay(a.checkIn), a.checkIn.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }), a.member.memberCode, fullName(a.member), a.method === 'QR_CODE' ? 'QR' : 'Front desk'])]);
  }
  const now = new Date();
  const rows = await db.member.findMany({ orderBy: { memberCode: 'asc' }, select: { memberCode: true, firstName: true, lastName: true, phone: true, email: true, status: true, joinedDate: true, subscriptions: { where: LIVE, orderBy: { endDate: 'desc' }, take: 1, select: { endDate: true, balanceAmount: true, plan: { select: { name: true } } } } } });
  return csv([['Member code', 'Name', 'Mobile', 'Email', 'Status', 'Joined', 'Plan', 'Plan ends', 'Due'], ...rows.map((m) => { const s = m.subscriptions[0]; return [m.memberCode, fullName(m), m.phone, m.email, m.status === 'INACTIVE' ? 'Inactive' : s && s.endDate > now ? 'Active' : s ? 'Expired' : 'No plan', istDay(m.joinedDate), s?.plan.name ?? '', s ? istDay(s.endDate) : '', s ? Number(s.balanceAmount) : 0]; })]);
}

/** Just the "needs your attention" lists (plans ending, dues, not coming). Used by the dashboard. */
export async function attentionNow(db: TenantPrismaClient) {
  return (await basic(db, resolveRange('month', {}), 'static')).attention;
}
