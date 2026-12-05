/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma rows read loosely */
/**
 * Reports page (gyms only). Definitions:
 *  New gyms       = gyms created in the period
 *  Lost gyms      = gyms with nothing running today whose last period ended/was cancelled in the period
 *  Churn rate     = lost ÷ gyms that were running at the start of the period
 *  Trial conv.    = trials started in the period that later got a paid period
 *  Renewal rate   = paid periods ending in the period that were followed by another period
 */
import { adminDB } from '@/lib/db/prisma';
import { UPGRADED_TO_NOTE } from '@/lib/billing/revenue';
import { buckets, pctChange, type ResolvedRange, type Window } from './range';

const db = adminDB as any;
const LIVE = ['ACTIVE', 'TRIAL', 'PAST_DUE'];
const DAY = 86_400_000;

interface GymRow {
  id: string;
  name: string;
  code: string;
  city: string | null;
  location: string;
  status: string;
  createdAt: Date;
  subs: any[];
}

const isTrial = (s: any) => s.status === 'TRIAL' || s.waivedReason === 'Free trial';
const closedByUpgrade = (s: any) => s.status === 'CANCELLED' && (s.notes ?? '').includes(UPGRADED_TO_NOTE);

/** When a gym's last period stopped (end date, or cancel time), if nothing is running now. */
function lostAt(g: GymRow, now: Date): Date | null {
  if (g.subs.some((s) => LIVE.includes(s.status) && new Date(s.startDate) <= now)) return null;
  const real = g.subs.filter((s) => !closedByUpgrade(s));
  if (!real.length) return null;
  const last = real.reduce((a, b) => (new Date(a.renewalDate) > new Date(b.renewalDate) ? a : b));
  const end = last.status === 'CANCELLED' ? new Date(Math.min(new Date(last.updatedAt).getTime(), new Date(last.renewalDate).getTime())) : new Date(last.renewalDate);
  return end <= now ? end : null;
}

function runningAt(g: GymRow, t: Date): boolean {
  return g.subs.some((s) => {
    if (new Date(s.startDate) > t) return false;
    const stop = s.status === 'CANCELLED' ? Math.min(new Date(s.updatedAt).getTime(), new Date(s.renewalDate).getTime()) : new Date(s.renewalDate).getTime() + (s.status === 'PAST_DUE' ? 7 * DAY : 0);
    return stop > t.getTime();
  });
}

function metrics(gyms: GymRow[], w: Window, now: Date) {
  const inW = (d: Date | null) => !!d && d >= w.from && d < w.to;
  const newGyms = gyms.filter((g) => inW(g.createdAt));
  const lost = gyms.filter((g) => inW(lostAt(g, now)));
  const startBase = gyms.filter((g) => runningAt(g, w.from)).length;

  const trialSubs = gyms.flatMap((g) => g.subs.filter((s) => isTrial(s) && inW(new Date(s.createdAt))).map((s) => ({ g, s })));
  const converted = trialSubs.filter(({ g, s }) => g.subs.some((x) => !isTrial(x) && Number(x.price) > 0 && new Date(x.createdAt) >= new Date(s.createdAt) && x.status !== 'CANCELLED'));

  const endingPaid = gyms.flatMap((g) =>
    g.subs.filter((s) => !isTrial(s) && !closedByUpgrade(s) && s.status !== 'CANCELLED' && inW(new Date(s.renewalDate))).map((s) => ({ g, s })),
  );
  const renewed = endingPaid.filter(({ g, s }) => g.subs.some((x) => x.id !== s.id && x.status !== 'CANCELLED' && new Date(x.startDate) >= new Date(new Date(s.startDate).getTime() + DAY)));

  return {
    newGyms: newGyms.length,
    lostGyms: lost.length,
    netGrowth: newGyms.length - lost.length,
    runningAtStart: startBase,
    churnRate: startBase > 0 ? Math.round((lost.length / startBase) * 1000) / 10 : null,
    trialsStarted: trialSubs.length,
    trialsConverted: converted.length,
    trialConversion: trialSubs.length ? Math.round((converted.length / trialSubs.length) * 1000) / 10 : null,
    renewalsDue: endingPaid.length,
    renewed: renewed.length,
    renewalRate: endingPaid.length ? Math.round((renewed.length / endingPaid.length) * 1000) / 10 : null,
    newList: newGyms,
    lostList: lost,
  };
}

export async function gymAnalytics(range: ResolvedRange, now = new Date()) {
  const raw = await db.gym.findMany({
    select: {
      id: true, name: true, code: true, city: true, location: true, status: true, createdAt: true,
      subscriptions: {
        select: { id: true, status: true, startDate: true, renewalDate: true, createdAt: true, updatedAt: true, price: true, notes: true, waivedReason: true, paymentStatus: true, amountPaid: true, dueDate: true, billingCycle: true, plan: { select: { id: true, name: true } } },
        orderBy: { startDate: 'asc' },
      },
    },
  });
  const gyms: GymRow[] = raw.map((g: any) => ({ ...g, subs: g.subscriptions }));

  const cur = metrics(gyms, range.current, now);
  const prev = range.previous ? metrics(gyms, range.previous, now) : null;
  const k = (key: keyof typeof cur, higherIsBetter = true) => {
    const v = cur[key] as number | null;
    const p = prev ? (prev[key] as number | null) : null;
    return { value: v, previous: p, change: v === null || p === null ? null : pctChange(v, p), higherIsBetter };
  };

  // Current state
  const current = (g: GymRow) => g.subs.filter((s) => LIVE.includes(s.status) && new Date(s.startDate) <= now).sort((a, b) => +new Date(b.startDate) - +new Date(a.startDate))[0] ?? null;
  const state = { total: gyms.length, active: 0, trial: 0, grace: 0, suspended: 0, noPlan: 0 };
  const planMix = new Map<string, { plan: string; gyms: number }>();
  const cycleMix = { MONTHLY: 0, YEARLY: 0 };
  const cityMix = new Map<string, number>();
  const atRisk: any[] = [];
  for (const g of gyms) {
    const s = current(g);
    if (g.status === 'SUSPENDED' || g.status === 'INACTIVE') state.suspended++;
    else if (!s) state.noPlan++;
    else if (s.status === 'PAST_DUE') state.grace++;
    else if (s.status === 'TRIAL') state.trial++;
    else state.active++;
    if (s && g.status !== 'SUSPENDED') {
      const pm = planMix.get(s.plan.id) ?? { plan: s.plan.name, gyms: 0 };
      pm.gyms++;
      planMix.set(s.plan.id, pm);
      if (!isTrial(s)) cycleMix[s.billingCycle as 'MONTHLY' | 'YEARLY']++;
    }
    const city = (g.city || g.location || 'Unknown').trim();
    cityMix.set(city, (cityMix.get(city) ?? 0) + 1);

    // At risk: grace, overdue invoice, trial/renewal ending within 7 days with nothing queued
    if (g.status === 'SUSPENDED') continue;
    const overdue = g.subs.filter((x) => ['PENDING', 'PARTIAL'].includes(x.paymentStatus) && x.status !== 'CANCELLED' && new Date(x.dueDate ?? x.startDate) < now);
    const queued = g.subs.some((x) => LIVE.includes(x.status) && new Date(x.startDate) > now);
    const daysLeft = s ? Math.ceil((+new Date(s.renewalDate) - +now) / DAY) : null;
    let reason: string | null = null;
    if (s?.status === 'PAST_DUE') reason = 'In grace period';
    else if (overdue.length) reason = `Overdue ₹${Math.round(overdue.reduce((a, x) => a + Number(x.price) - Number(x.amountPaid), 0)).toLocaleString('en-IN')}`;
    else if (s && !queued && daysLeft !== null && daysLeft <= 7) reason = s.status === 'TRIAL' ? `Trial ends in ${Math.max(0, daysLeft)}d` : `Renewal due in ${Math.max(0, daysLeft)}d`;
    if (reason) atRisk.push({ gymId: g.id, name: g.name, code: g.code, plan: s?.plan?.name ?? null, reason, severity: s?.status === 'PAST_DUE' || overdue.length ? 'high' : 'medium' });
  }

  // Trend: new / lost per bucket + total gyms at bucket end
  const lostDates = gyms.map((g) => lostAt(g, now));
  const trend = buckets(range.current, range.bucket).map((b) => ({
    label: b.label,
    newGyms: gyms.filter((g) => g.createdAt >= b.start && g.createdAt < b.end).length,
    lostGyms: lostDates.filter((d) => d && d >= b.start && d < b.end).length,
    totalGyms: gyms.filter((g) => g.createdAt < b.end).length - lostDates.filter((d) => d && d < b.end).length,
  }));

  const brief = (g: GymRow) => ({ gymId: g.id, name: g.name, code: g.code, city: g.city || g.location, createdAt: g.createdAt.toISOString(), plan: current(g)?.plan?.name ?? null, status: g.status });

  return {
    range: {
      key: range.key,
      current: { from: range.current.from.toISOString(), to: range.current.to.toISOString(), label: range.current.label },
      previous: range.previous ? { from: range.previous.from.toISOString(), to: range.previous.to.toISOString(), label: range.previous.label } : null,
      bucket: range.bucket,
    },
    state,
    kpis: {
      newGyms: k('newGyms'),
      lostGyms: k('lostGyms', false),
      netGrowth: k('netGrowth'),
      churnRate: k('churnRate', false),
      trialsStarted: k('trialsStarted'),
      trialConversion: k('trialConversion'),
      renewalRate: k('renewalRate'),
    },
    detail: {
      trialsConverted: cur.trialsConverted,
      renewalsDue: cur.renewalsDue,
      renewed: cur.renewed,
      runningAtStart: cur.runningAtStart,
    },
    trend,
    planMix: Array.from(planMix.values()).sort((a, b) => b.gyms - a.gyms),
    cycleMix,
    cities: Array.from(cityMix, ([city, count]) => ({ city, count })).sort((a, b) => b.count - a.count).slice(0, 8),
    atRisk: atRisk.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'high' ? -1 : 1)).slice(0, 12),
    newGyms: cur.newList.sort((a, b) => +b.createdAt - +a.createdAt).slice(0, 8).map(brief),
    lostGyms: cur.lostList.slice(0, 8).map(brief),
  };
}
