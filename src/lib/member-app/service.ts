/**
 * Member app data. Every function reads only what its screen shows.
 * Dates use the India calendar (a check-in at 11:30 pm belongs to that day).
 */
import { adminDB, type TenantPrismaClient } from '@/lib/db/prisma';
import type { GymEntitlements } from '@/lib/auth/entitlements';
import { getProfile, getRules } from '@/lib/gymadmin/settings/service';
import { InputError } from '@/lib/gymadmin/http';
import { myGymsFor } from './auth';
import type {
  MemberBadge,
  MemberExercise,
  MemberFeatures,
  MemberHome,
  MemberLeaderboard,
  MemberLogEntry,
  MemberMe,
  MemberPlans,
  MemberProgressView,
  MemberWorkoutView,
  MembershipStateM,
} from '@/types/memberApp';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
/** For @db.Date columns (WorkoutLog.day): the IST calendar day as UTC midnight, so it isn't saved as the day before. */
const dateOnly = (s: string) => new Date(`${s}T00:00:00Z`);
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const istWeekday = (d = new Date()) => WEEKDAYS[new Date(`${istDay(d)}T12:00:00+05:30`).getUTCDay()];
const LIVE = { status: { not: 'CANCELLED' as const } };
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export const memberFeatures = (ent: GymEntitlements): MemberFeatures => {
  const f = ent.enabledFeatures;
  const workouts = !!f.trainer_workouts;
  return {
    qrCheckin: !!f.attendance_qr,
    workouts,
    logging: workouts && !!f.workout_logging,
    streaks: !!f.member_streaks,
    progress: !!f.member_progress,
    leaderboard: !!f.member_streaks && !!f.member_leaderboard,
    payments: !!f.payments,
  };
};

/** Monday-start week (India) as YYYY-MM-DD of its Monday. */
function weekKey(day: string) {
  const d = new Date(`${day}T12:00:00+05:30`);
  const dow = (d.getUTCDay() + 6) % 7;
  return istDay(new Date(d.getTime() - dow * DAY));
}

/** Current streak (consecutive days, today may still be pending) and best streak in the window. */
export function streaks(days: Set<string>, now = new Date()) {
  const today = istDay(now);
  let current = 0;
  for (let i = days.has(today) ? 0 : 1; i < 400; i++) {
    if (days.has(istDay(new Date(now.getTime() - i * DAY)))) current++;
    else break;
  }
  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev && istDay(new Date(dayStart(prev).getTime() + DAY + 3600_000)) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current) };
}

async function gymContact(gymId: string) {
  const g = await adminDB.gym.findUnique({ where: { id: gymId }, select: { name: true, contactPhone: true, ownerPhone: true, address: true, location: true, city: true } });
  return {
    name: g?.name ?? 'Your gym',
    phone: g?.contactPhone || g?.ownerPhone || null,
    address: [g?.address, g?.location, g?.city].filter(Boolean).join(', ') || null,
  };
}

/* ───────── Home ───────── */

export async function memberHome(db: TenantPrismaClient, gymId: string, memberId: string, ent: GymEntitlements): Promise<MemberHome> {
  const features = memberFeatures(ent);
  const now = new Date();
  const since = new Date(now.getTime() - 400 * DAY);
  const [m, rules, gym, gyms] = await Promise.all([
    db.member.findUnique({
      where: { id: memberId },
      select: {
        firstName: true,
        memberCode: true,
        status: true,
        weeklyGoal: true,
        subscriptions: { where: { ...LIVE, startDate: { lte: now } }, orderBy: { endDate: 'desc' }, take: 1, select: { endDate: true, plan: { select: { name: true } } } },
        attendances: { where: { checkIn: { gte: since } }, orderBy: { checkIn: 'desc' }, select: { checkIn: true } },
        workoutPlans: features.workouts ? { where: { isActive: true }, orderBy: { updatedAt: 'desc' }, take: 5, select: { title: true, exercises: true } } : false,
      },
    }),
    getRules(db),
    gymContact(gymId),
    myGymsFor(gymId, memberId),
  ]);
  if (!m) throw new InputError('We couldn’t find your membership.', 404);

  const dues = await db.subscription.aggregate({ where: { memberId, ...LIVE }, _sum: { balanceAmount: true } });
  const sub = m.subscriptions[0];
  let state: MembershipStateM = 'none';
  if (m.status === 'FROZEN') state = 'frozen';
  else if (sub) state = sub.endDate <= now ? 'expired' : sub.endDate.getTime() - now.getTime() <= rules.reminderDays * DAY ? 'ending' : 'active';
  const daysLeft = sub && sub.endDate > now ? Math.ceil((sub.endDate.getTime() - now.getTime()) / DAY) : null;

  const today = istDay(now);
  const todayVisit = m.attendances.find((a) => istDay(a.checkIn) === today) ?? null;

  let streak: MemberHome['streak'] = null;
  if (features.streaks) {
    const days = new Set(m.attendances.map((a) => istDay(a.checkIn)));
    const s = streaks(days, now);
    const wk = weekKey(today);
    const weekDays = [...days].filter((d) => weekKey(d) === wk).sort();
    streak = { current: s.current, best: s.best, weekDone: weekDays.length, weeklyGoal: m.weeklyGoal, weekStart: wk, weekDays };
  }

  let nextWorkout: MemberHome['nextWorkout'] = null;
  if (features.workouts && m.workoutPlans) {
    const day = istWeekday(now);
    for (const p of m.workoutPlans) {
      const ex = (Array.isArray(p.exercises) ? p.exercises : []) as { day?: string }[];
      const todays = ex.filter((e) => (e.day || '') === day || e.day === 'Any' || !e.day);
      if (todays.length) {
        nextWorkout = { title: p.title, day, count: todays.length };
        break;
      }
    }
  }

  // achievement badges (whole history, not only the last 400 days)
  const [firstVisit, thirtieth, totalVisits] = await Promise.all([
    db.attendance.findFirst({ where: { memberId }, orderBy: { checkIn: 'asc' }, select: { checkIn: true } }),
    db.attendance.findFirst({ where: { memberId }, orderBy: { checkIn: 'asc' }, skip: 29, select: { checkIn: true } }),
    db.attendance.count({ where: { memberId } }),
  ]);
  const bestEver = streaks(new Set(m.attendances.map((a) => istDay(a.checkIn))), now).best;
  const badges: MemberBadge[] = [
    { key: 'first_visit', title: 'First visit', hint: 'Checked in for the first time', earned: Boolean(firstVisit), earnedOn: firstVisit ? istDay(firstVisit.checkIn) : null, progress: Math.min(totalVisits, 1), target: 1 },
    { key: 'streak_7', title: '7-day streak', hint: 'Came 7 days in a row', earned: bestEver >= 7, earnedOn: null, progress: Math.min(bestEver, 7), target: 7 },
    { key: 'visits_30', title: '30 visits', hint: 'Checked in 30 times', earned: Boolean(thirtieth), earnedOn: thirtieth ? istDay(thirtieth.checkIn) : null, progress: Math.min(totalVisits, 30), target: 30 },
  ];

  const monthKey = today.slice(0, 7);
  const monthVisits = new Set(m.attendances.map((a) => istDay(a.checkIn)).filter((d) => d.startsWith(monthKey))).size;
  const rank = features.leaderboard ? (await memberLeaderboard(db, memberId).catch(() => null))?.me?.rank || null : null;

  return {
    firstName: m.firstName,
    memberCode: m.memberCode,
    month: { visits: monthVisits, rank },
    recent: m.attendances.slice(0, 5).map((a) => a.checkIn.toISOString()),
    gym,
    features,
    membership: { state, planName: sub?.plan.name ?? null, endsOn: sub ? sub.endDate.toISOString() : null, daysLeft, due: Math.round(Number(dues._sum.balanceAmount ?? 0)) },
    today: { checkedIn: Boolean(todayVisit), at: todayVisit ? todayVisit.checkIn.toISOString() : null },
    streak,
    nextWorkout,
    gymsCount: gyms.length,
    badges: features.streaks ? badges : [],
  };
}

/* ───────── Workout ───────── */

const exKey = (planId: string, i: number) => `${planId}:${i}`;

export async function memberWorkout(db: TenantPrismaClient, memberId: string, features: MemberFeatures): Promise<MemberWorkoutView> {
  const now = new Date();
  const today = istDay(now);
  const [plans, logs] = await Promise.all([
    db.workoutPlan.findMany({
      where: { memberId, isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, notes: true, exercises: true, updatedAt: true, trainer: { select: { name: true } } },
    }),
    features.logging
      ? db.workoutLog.findMany({
          where: { memberId, day: { gte: dateOnly(istDay(new Date(now.getTime() - 30 * DAY))) } },
          orderBy: [{ day: 'desc' }, { createdAt: 'asc' }],
          take: 400,
          select: { id: true, day: true, exercise: true, sets: true, reps: true, weight: true },
        })
      : Promise.resolve(null),
  ]);
  const entry = (l: { id: string; exercise: string; sets: number; reps: string | null; weight: string | null }): MemberLogEntry => ({ id: l.id, exercise: l.exercise, sets: l.sets, reps: l.reps, weight: l.weight });
  let logged: MemberLogEntry[] | null = null;
  let history: MemberWorkoutView['history'] = null;
  if (logs) {
    const byDay = new Map<string, MemberLogEntry[]>();
    for (const l of logs) {
      const k = l.day.toISOString().slice(0, 10);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k)!.push(entry(l));
    }
    logged = byDay.get(today) ?? [];
    history = [...byDay.entries()].filter(([d]) => d !== today).map(([day, items]) => ({ day, items }));
  }
  return {
    plans: plans.map((p) => ({
      id: p.id,
      title: p.title,
      notes: p.notes ?? null,
      trainerName: p.trainer?.name ?? null,
      updatedAt: p.updatedAt.toISOString(),
      exercises: ((Array.isArray(p.exercises) ? p.exercises : []) as Partial<MemberExercise>[]).map((e, i) => ({
        key: exKey(p.id, i),
        day: String(e.day || 'Any'),
        name: String(e.name || 'Exercise'),
        sets: typeof e.sets === 'number' ? e.sets : null,
        reps: String(e.reps ?? ''),
        weight: String(e.weight ?? ''),
        restSec: typeof e.restSec === 'number' ? e.restSec : null,
        notes: String(e.notes ?? ''),
      })),
    })),
    today,
    todayDay: istWeekday(now),
    logged,
    history,
  };
}

/** Tick an exercise for today (or update it). Only exercises from the member's own active plans. */
export async function logExercise(db: TenantPrismaClient, memberId: string, body: { planId?: unknown; exercise?: unknown; sets?: unknown; reps?: unknown; weight?: unknown }) {
  const planId = typeof body.planId === 'string' ? body.planId : '';
  const name = typeof body.exercise === 'string' ? body.exercise.trim().slice(0, 80) : '';
  if (!planId || !name) throw new InputError('Choose an exercise.', 400);
  const plan = await db.workoutPlan.findFirst({ where: { id: planId, memberId, isActive: true }, select: { id: true, exercises: true } });
  if (!plan) throw new InputError('This workout plan isn’t available.', 404);
  const exists = ((Array.isArray(plan.exercises) ? plan.exercises : []) as { name?: string }[]).some((e) => (e.name || '').trim() === name);
  if (!exists) throw new InputError('This exercise isn’t in your plan.', 400);
  const sets = Number(body.sets);
  const clean = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
  const day = dateOnly(istDay(new Date()));
  const data = { sets: Number.isInteger(sets) && sets >= 0 && sets <= 50 ? sets : 0, reps: clean(body.reps, 20), weight: clean(body.weight, 20) };
  const found = await db.workoutLog.findFirst({ where: { memberId, day, exercise: name }, select: { id: true } });
  const row = found
    ? await db.workoutLog.update({ where: { id: found.id }, data, select: { id: true, exercise: true, sets: true, reps: true, weight: true } })
    : await db.workoutLog.create({ data: { memberId, planId: plan.id, day, exercise: name, ...data }, select: { id: true, exercise: true, sets: true, reps: true, weight: true } });
  return row;
}

export async function unlogExercise(db: TenantPrismaClient, memberId: string, logId: string) {
  const today = dateOnly(istDay(new Date()));
  // only today's ticks can be undone — history stays as it was
  const r = await db.workoutLog.deleteMany({ where: { id: logId, memberId, day: today } });
  if (!r.count) throw new InputError('Only today’s exercises can be unticked.', 400);
  return { id: logId };
}

/* ───────── Progress ───────── */

export async function memberProgress(db: TenantPrismaClient, memberId: string, features: MemberFeatures, monthParam?: unknown): Promise<MemberProgressView> {
  const now = new Date();
  const thisMonth = istDay(now).slice(0, 7);
  const month = typeof monthParam === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) && monthParam <= thisMonth ? monthParam : thisMonth;
  const [y, mo] = month.split('-').map(Number);
  const trendFrom = dayStart(`${new Date(Date.UTC(y, mo - 6, 1)).toISOString().slice(0, 7)}-01`);
  const monthTo = dayStart(`${new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7)}-01`);
  const [visits, workouts, measurements] = await Promise.all([
    db.attendance.findMany({ where: { memberId, checkIn: { gte: trendFrom, lt: monthTo } }, select: { checkIn: true } }),
    features.logging ? db.workoutLog.findMany({ where: { memberId, day: { gte: dateOnly(`${month}-01`), lt: dateOnly(`${new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7)}-01`) } }, distinct: ['day'], select: { day: true } }) : Promise.resolve([]),
    features.progress
      ? db.memberMeasurement.findMany({ where: { memberId }, orderBy: { date: 'desc' }, take: 40, select: { id: true, date: true, weightKg: true, bodyFat: true, waistCm: true, addedBy: true } })
      : Promise.resolve(null),
  ]);
  const days = new Set(visits.map((v) => istDay(v.checkIn)));
  const monthDays = [...days].filter((d) => d.startsWith(month)).sort();
  const trend = Array.from({ length: 6 }, (_, i) => {
    const key = new Date(Date.UTC(y, mo - 6 + i, 1)).toISOString().slice(0, 7);
    return {
      month: key,
      label: new Date(`${key}-15T12:00:00+05:30`).toLocaleDateString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }),
      days: [...days].filter((d) => d.startsWith(key)).length,
    };
  });
  return {
    month,
    visitDays: monthDays,
    trend,
    summary: { visits: monthDays.length, workouts: workouts.length, bestStreak: streaks(new Set(monthDays), month === thisMonth ? now : monthTo).best },
    weightGoalKg: features.progress ? num((await db.member.findUnique({ where: { id: memberId }, select: { weightGoalKg: true } }))?.weightGoalKg) : null,
    measurements: measurements
      ? measurements.map((x) => ({ id: x.id, date: istDay(x.date), weightKg: num(x.weightKg), bodyFat: num(x.bodyFat), waistCm: num(x.waistCm), byMe: x.addedBy === 'member' }))
      : null,
  };
}

/** Member adds their own weight (marked "added by you"). One entry per day — the latest wins. */
export async function addMyWeight(db: TenantPrismaClient, memberId: string, body: { weightKg?: unknown }) {
  const w = Number(body.weightKg);
  if (!Number.isFinite(w) || w < 20 || w > 300) throw new InputError('Enter your weight in kg (20–300).', 400, 'weightKg');
  const day = dayStart(istDay(new Date()));
  const mine = await db.memberMeasurement.findFirst({ where: { memberId, date: day, addedBy: 'member' }, select: { id: true } });
  const weightKg = Math.round(w * 10) / 10;
  if (mine) await db.memberMeasurement.update({ where: { id: mine.id }, data: { weightKg } });
  else await db.memberMeasurement.create({ data: { memberId, date: day, weightKg, addedBy: 'member' } });
  return { weightKg };
}

export async function deleteMyWeight(db: TenantPrismaClient, memberId: string, id: string) {
  const r = await db.memberMeasurement.deleteMany({ where: { id, memberId, addedBy: 'member' } });
  if (!r.count) throw new InputError('You can only remove entries you added.', 400);
  return { id };
}

/* ───────── Leaderboard ───────── */

const shortName = (first: string, last: string) => `${first}${last ? ` ${last.charAt(0).toUpperCase()}.` : ''}`;

export async function memberLeaderboard(db: TenantPrismaClient, memberId: string): Promise<MemberLeaderboard> {
  const now = new Date();
  const month = istDay(now).slice(0, 7);
  const rows = await db.attendance.findMany({
    where: { checkIn: { gte: dayStart(`${month}-01`) }, member: { status: { not: 'INACTIVE' } } },
    select: { memberId: true, checkIn: true },
  });
  const days = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!days.has(r.memberId)) days.set(r.memberId, new Set());
    days.get(r.memberId)!.add(istDay(r.checkIn));
  }
  const ids = [...days.keys()];
  const people = ids.length ? await db.member.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true, hideFromLeaderboard: true } }) : [];
  const me = await db.member.findUnique({ where: { id: memberId }, select: { hideFromLeaderboard: true, firstName: true, lastName: true } });
  const visible = people.filter((p) => !p.hideFromLeaderboard || p.id === memberId);
  // same days → same rank (1, 2, 2, 4)
  const sorted = visible.map((p) => ({ p, d: days.get(p.id)!.size })).sort((a, b) => b.d - a.d || a.p.firstName.localeCompare(b.p.firstName));
  let rank = 0;
  let last = -1;
  const ranked = sorted.map((x, i) => {
    if (x.d !== last) {
      rank = i + 1;
      last = x.d;
    }
    return { rank, name: shortName(x.p.firstName, x.p.lastName), days: x.d, me: x.p.id === memberId, hidden: x.p.hideFromLeaderboard };
  });
  // a hidden member still sees their own rank, but isn't shown to anyone else
  const top = ranked.filter((r) => !r.hidden || r.me).slice(0, 10).map(({ hidden: _h, ...r }) => r);
  const mine = ranked.find((r) => r.me);
  return {
    month,
    top: top.filter((r) => !(r.me && me?.hideFromLeaderboard)),
    me: mine ? { rank: mine.rank, name: mine.name, days: mine.days, me: true } : me ? { rank: 0, name: shortName(me.firstName, me.lastName), days: 0, me: true } : null,
    hidden: Boolean(me?.hideFromLeaderboard),
  };
}

/* ───────── Me ───────── */

export async function memberMe(db: TenantPrismaClient, gymId: string, memberId: string): Promise<MemberMe> {
  const [m, gym, gyms] = await Promise.all([
    db.member.findUnique({
      where: { id: memberId },
      select: { firstName: true, lastName: true, phone: true, memberCode: true, joinedDate: true, goal: true, medicalNotes: true, weeklyGoal: true, hideFromLeaderboard: true },
    }),
    gymContact(gymId),
    myGymsFor(gymId, memberId),
  ]);
  if (!m) throw new InputError('We couldn’t find your membership.', 404);
  const p = await getProfile(db, gymId);
  const today = istDay(new Date());
  const timings: MemberMe['timings'] = {
    open: p.openTime,
    close: p.closeTime,
    weeklyOff: p.weeklyOff,
    holidays: p.holidays.filter((h) => h.date >= today).slice(0, 6),
  };
  return {
    timings,
    name: `${m.firstName} ${m.lastName}`.trim(),
    firstName: m.firstName,
    phone: m.phone,
    memberCode: m.memberCode,
    joinedOn: m.joinedDate.toISOString(),
    goal: m.goal ?? null,
    healthNotes: m.medicalNotes ?? null,
    weeklyGoal: m.weeklyGoal,
    hideFromLeaderboard: m.hideFromLeaderboard,
    gym,
    gyms: gyms.map(({ memberId: _m, ...g }) => g),
  };
}

export async function updateMe(db: TenantPrismaClient, memberId: string, body: { weeklyGoal?: unknown; hideFromLeaderboard?: unknown; weightGoalKg?: unknown }, ent: GymEntitlements) {
  const f = memberFeatures(ent);
  // each setting belongs to a plan feature
  if (body.weeklyGoal !== undefined && !f.streaks) throw new InputError('Streaks are not enabled for your gym.', 403);
  if (body.hideFromLeaderboard !== undefined && !f.leaderboard) throw new InputError('The leaderboard is not enabled for your gym.', 403);
  if (body.weightGoalKg !== undefined && !f.progress) throw new InputError('Progress tracking is not enabled for your gym.', 403);
  const data: { weeklyGoal?: number; hideFromLeaderboard?: boolean; weightGoalKg?: number | null } = {};
  if (body.weightGoalKg !== undefined) {
    if (body.weightGoalKg === null || body.weightGoalKg === '') data.weightGoalKg = null;
    else {
      const w = Number(body.weightGoalKg);
      if (!Number.isFinite(w) || w < 20 || w > 300) throw new InputError('Enter a goal weight in kg (20–300).', 400, 'weightGoalKg');
      data.weightGoalKg = Math.round(w * 10) / 10;
    }
  }
  if (body.weeklyGoal !== undefined) {
    const g = Number(body.weeklyGoal);
    if (!Number.isInteger(g) || g < 1 || g > 7) throw new InputError('Choose 1–7 days a week.', 400, 'weeklyGoal');
    data.weeklyGoal = g;
  }
  if (body.hideFromLeaderboard !== undefined) data.hideFromLeaderboard = body.hideFromLeaderboard === true;
  await db.member.update({ where: { id: memberId }, data, select: { id: true } });
  return data;
}

/* ───────── Plans (history) ───────── */

const METHOD: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer' };

export async function memberPlans(db: TenantPrismaClient, memberId: string, features: MemberFeatures): Promise<MemberPlans> {
  const now = new Date();
  const [subs, pays, m] = await Promise.all([
    db.subscription.findMany({
      where: { memberId },
      orderBy: { startDate: 'desc' },
      take: 60,
      select: {
        id: true, startDate: true, endDate: true, status: true, totalAmount: true, discountAmount: true, paidAmount: true, balanceAmount: true,
        plan: { select: { name: true } },
        freezes: { select: { days: true } },
      },
    }),
    // payment history only when the plan has Payments
    features.payments
      ? db.payment.findMany({
      where: { memberId, status: 'COMPLETED', },
      orderBy: { paymentDate: 'desc' },
      take: 100,
      select: { id: true, paymentDate: true, amount: true, paymentMethod: true, invoiceNumber: true, subscription: { select: { plan: { select: { name: true } } } } },
    })
      : Promise.resolve([]),
    db.member.findUnique({ where: { id: memberId }, select: { joinedDate: true } }),
  ]);
  const periods = subs.map((x) => {
    const state: 'current' | 'upcoming' | 'ended' | 'cancelled' =
      x.status === 'CANCELLED' ? 'cancelled' : x.startDate > now ? 'upcoming' : x.endDate <= now ? 'ended' : 'current';
    return {
      id: x.id,
      planName: x.plan.name,
      start: x.startDate.toISOString(),
      end: x.endDate.toISOString(),
      state,
      total: Number(x.totalAmount),
      discount: Number(x.discountAmount),
      paid: Number(x.paidAmount),
      due: state === 'cancelled' ? 0 : Number(x.balanceAmount),
      frozenDays: x.freezes.reduce((a, f) => a + f.days, 0),
    };
  });
  return {
    periods,
    payments: pays.map((p) => ({
      id: p.id,
      date: p.paymentDate.toISOString(),
      amount: Number(p.amount),
      method: METHOD[p.paymentMethod] ?? p.paymentMethod,
      invoice: p.invoiceNumber,
      planName: p.subscription?.plan.name ?? null,
    })),
    totals: {
      paid: Math.round(pays.reduce((a, p) => a + Number(p.amount), 0)),
      due: Math.round(periods.reduce((a, p) => a + p.due, 0)),
      since: m?.joinedDate.toISOString() ?? null,
    },
  };
}
