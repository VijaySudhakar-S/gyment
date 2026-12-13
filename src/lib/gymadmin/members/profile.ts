/**
 * Member profile: one call for the whole page, plus the money actions on it.
 *
 *  renewMember     – adds the next period (no overlap with another live period), optional payment
 *  collectPayment  – records a payment against a period's balance (never more than the balance)
 *  cancelPeriod    – only while nothing has been paid on it (payments are revenue history)
 *
 * Member status follows the periods: any live period → ACTIVE, else EXPIRED (INACTIVE/FROZEN are left alone).
 */
import { adminDB } from '@/lib/db/prisma';
import type { Prisma } from '@tenantDB/index';
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { generateUniqueInvoiceNumber } from '@/utils/invoiceHelper';
import type { CollectPayload, GenderKey, MemberPayMethod, MemberPaymentItem, MemberPeriod, MemberProfile, MemberStateKey, PeriodStatusKey, RenewPayload } from '@/types/memberships';
import { InputError } from '@/lib/gymadmin/http';
import { addMonths } from './service';
import { changeCredit } from './actions';
import { getRules } from '@/lib/gymadmin/settings/service';
import { memberQrToken } from '@/lib/auth/memberQr';

const DAY = 86_400_000;
const METHODS: MemberPayMethod[] = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'];
const r2 = (n: number) => Math.round(n * 100) / 100;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const nice = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);

function parseDay(v: unknown, field: string) {
  const s = str(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(dayStart(s).getTime())) throw new InputError('Pick a valid date.', 400, field);
  return dayStart(s);
}

function money(v: unknown, field: string, max: number, min = 0) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n) || n < min || n > max + 1e-9) throw new InputError(max <= 0 ? 'Nothing is due on this period.' : `Enter an amount between ₹${min} and ₹${max.toLocaleString('en-IN')}.`, 400, field);
  return r2(n);
}

const method = (v: unknown): MemberPayMethod => METHODS.find((m) => m === str(v).toUpperCase()) ?? 'CASH';

/* ───────── read ───────── */

type SubRow = Prisma.SubscriptionGetPayload<{ include: { plan: { select: { id: true; name: true; durationMonths: true; price: true; isActive: true } }; payments: true } }>;

function paymentView(p: SubRow['payments'][number], planName: string | null): MemberPaymentItem {
  return {
    id: p.id,
    invoiceNumber: p.invoiceNumber,
    amount: Number(p.amount),
    method: p.paymentMethod as MemberPayMethod,
    reference: p.transactionRef ?? null,
    paidAt: p.paymentDate.toISOString(),
    note: p.notes ?? null,
    periodId: p.subscriptionId ?? null,
    planName,
  };
}

function periodView(s: SubRow, now: Date): MemberPeriod {
  let status: PeriodStatusKey;
  if (s.status === 'CANCELLED') status = 'cancelled';
  else if (s.startDate > now) status = 'upcoming';
  else if (s.endDate > now && s.status !== 'EXPIRED') status = 'current';
  else status = 'ended';
  const paid = Number(s.paidAmount);
  return {
    id: s.id,
    plan: { id: s.plan.id, name: s.plan.name, durationMonths: s.plan.durationMonths },
    startDate: s.startDate.toISOString(),
    endDate: s.endDate.toISOString(),
    status,
    total: Number(s.totalAmount),
    discount: Number(s.discountAmount ?? 0),
    paid,
    balance: status === 'cancelled' ? 0 : Number(s.balanceAmount),
    daysLeft: status === 'current' || status === 'upcoming' ? Math.ceil((s.endDate.getTime() - now.getTime()) / DAY) : null,
    totalDays: Math.max(1, Math.round((s.endDate.getTime() - s.startDate.getTime()) / DAY)),
    payments: s.payments.map((p) => paymentView(p, s.plan.name)),
    canCancel: status !== 'cancelled' && paid === 0 && s.payments.length === 0,
  };
}

export async function getMemberProfile(db: TenantPrismaClient, id: string, ctx: { gymId: string; gymName: string }): Promise<MemberProfile> {
  const appLink = await adminDB.memberDirectory.findUnique({ where: { gymId_memberId: { gymId: ctx.gymId, memberId: id } }, select: { pinHash: true, appAccess: true } }).catch(() => null);
  const now = new Date();
  const monthStart = dayStart(`${istDay(now).slice(0, 7)}-01`);
  const m = await db.member.findUnique({
    where: { id },
    include: {
      assignedTrainer: { select: { id: true, name: true } },
      subscriptions: { orderBy: { startDate: 'desc' }, take: 40, include: { plan: { select: { id: true, name: true, durationMonths: true, price: true, isActive: true } }, payments: { orderBy: { paymentDate: 'desc' }, take: 50 } } },
      attendances: { orderBy: { checkIn: 'desc' }, take: 30, select: { id: true, checkIn: true, method: true } },
      freezes: { orderBy: { startDate: 'desc' }, take: 10 },
      memberNotes: { orderBy: { createdAt: 'desc' }, take: 30 },
      measurements: { orderBy: { date: 'asc' }, take: 60 },
      activities: { orderBy: { createdAt: 'desc' }, take: 60 },
    },
  });
  if (!m) throw new InputError('Member not found.', 404);
  const since = new Date(now.getTime() - 42 * DAY);
  const [visitsTotal, visitsMonth, loosePayments, recentDays] = await Promise.all([
    db.attendance.count({ where: { memberId: id } }),
    db.attendance.count({ where: { memberId: id, checkIn: { gte: monthStart } } }),
    db.payment.findMany({ where: { memberId: id, subscriptionId: null }, orderBy: { paymentDate: 'desc' }, take: 50 }),
    db.attendance.findMany({ where: { memberId: id, checkIn: { gte: since } }, select: { checkIn: true } }),
  ]);

  const rules = await getRules(db);
  const periods = m.subscriptions.map((s) => periodView(s, now));
  const current = periods.find((p) => p.status === 'current') ?? null;
  const upcoming = [...periods].reverse().find((p) => p.status === 'upcoming') ?? null;
  const payments = [...periods.flatMap((p) => p.payments), ...loosePayments.map((p) => paymentView(p as SubRow['payments'][number], null))].sort((a, b) => (a.paidAt < b.paidAt ? 1 : -1));
  const live = periods.filter((p) => p.status !== 'cancelled');
  const latestEnd = live.reduce<Date | null>((acc, p) => (!acc || new Date(p.endDate) > acc ? new Date(p.endDate) : acc), null);

  const todayKey = istDay(now);
  const tStart = dayStart(todayKey);
  const activeFreeze = m.freezes.find((f) => f.startDate <= tStart && f.endDate >= tStart) ?? null;
  const nextFreeze = activeFreeze ?? [...m.freezes].reverse().find((f) => f.startDate > tStart) ?? null;

  let state: MemberStateKey;
  if (m.status === 'INACTIVE' || m.status === 'FROZEN') state = 'inactive';
  else if (activeFreeze) state = 'frozen';
  else if (!live.length) state = 'no_plan';
  else if (current) state = (current.daysLeft ?? 0) <= rules.reminderDays && !upcoming ? 'expiring' : 'active';
  else if (upcoming) state = 'active';
  else state = 'expired';

  const dob = m.dob ? m.dob : null;
  const age = dob ? Math.floor((now.getTime() - dob.getTime()) / (365.25 * DAY)) : null;
  const nextStart = latestEnd && latestEnd > now ? istDay(latestEnd) : istDay(now);

  // visit stats from the last 6 weeks of days
  const daySet = new Set(recentDays.map((a) => istDay(a.checkIn)));
  let streak = 0;
  for (let i = daySet.has(todayKey) ? 0 : 1; i < 42; i++) {
    if (daySet.has(istDay(new Date(now.getTime() - i * DAY)))) streak++;
    else break;
  }
  const last28 = recentDays.filter((a) => a.checkIn.getTime() >= now.getTime() - 28 * DAY).length;
  const todayVisit = m.attendances.find((a) => istDay(a.checkIn) === todayKey) ?? null;

  let checkInBlock: string | null = null;
  if (state === 'inactive') checkInBlock = 'Marked inactive';
  else if (activeFreeze) checkInBlock = `Frozen until ${nice(activeFreeze.endDate)}`;
  else if (!current) checkInBlock = upcoming ? `Plan starts ${nice(new Date(upcoming.startDate))}` : 'No running plan';

  const curRow = current ? m.subscriptions.find((s) => s.id === current.id)! : null;

  return {
    gymName: ctx.gymName,
    qrToken: memberQrToken(ctx.gymId, m.id),
    goal: m.goal ?? null,
    medicalNotes: m.medicalNotes ?? null,
    freeze: nextFreeze ? { startDate: nextFreeze.startDate.toISOString(), endDate: nextFreeze.endDate.toISOString(), days: nextFreeze.days, reason: nextFreeze.reason, active: !!activeFreeze } : null,
    checkedInToday: todayVisit?.checkIn.toISOString() ?? null,
    checkInBlock,
    stats: { streak, perWeek: Math.round((last28 / 4) * 10) / 10 },
    switchPreview: curRow ? changeCredit(curRow, tStart) : null,
    notesLog: m.memberNotes.map((n) => ({ id: n.id, body: n.body, author: n.authorName, createdAt: n.createdAt.toISOString() })),
    measurements: m.measurements.map((x) => ({
      id: x.id,
      date: istDay(x.date),
      weightKg: x.weightKg == null ? null : Number(x.weightKg),
      bodyFat: x.bodyFat == null ? null : Number(x.bodyFat),
      chestCm: x.chestCm == null ? null : Number(x.chestCm),
      waistCm: x.waistCm == null ? null : Number(x.waistCm),
      hipsCm: x.hipsCm == null ? null : Number(x.hipsCm),
      armsCm: x.armsCm == null ? null : Number(x.armsCm),
      note: x.addedBy === 'member' ? [x.note, 'Added by the member in the app'].filter(Boolean).join(' · ') : x.note,
    })),
    activity: m.activities.map((a) => ({ id: a.id, type: a.type, text: a.text, actor: a.actorName, at: a.createdAt.toISOString() })),
    id: m.id,
    memberCode: m.memberCode,
    name: `${m.firstName} ${m.lastName}`.trim(),
    phone: m.phone,
    email: m.email ?? null,
    gender: m.gender as GenderKey,
    dateOfBirth: dob ? istDay(dob) : null,
    age,
    address: m.address ?? null,
    notes: m.notes ?? null,
    emergencyName: m.emergencyName ?? null,
    emergencyPhone: m.emergencyPhone ?? null,
    joinedDate: m.joinedDate.toISOString(),
    status: m.status as MemberProfile['status'],
    state,
    trainer: m.assignedTrainer,
    hasAppPin: Boolean(appLink?.pinHash && appLink.appAccess),
    current,
    upcoming,
    periods,
    payments,
    dues: r2(live.reduce((a, p) => a + p.balance, 0)),
    totalPaid: r2(payments.reduce((a, p) => a + p.amount, 0)),
    visits: { total: visitsTotal, thisMonth: visitsMonth, last: m.attendances[0]?.checkIn.toISOString() ?? null, recent: m.attendances.slice(0, 12).map((a) => ({ id: a.id, checkIn: a.checkIn.toISOString(), method: a.method as 'MANUAL' | 'QR_CODE' })), days: [...new Set(recentDays.map((a) => istDay(a.checkIn)))] },
    nextStartDate: nextStart,
  };
}

/* ───────── write ───────── */

async function syncMemberStatus(tx: Prisma.TransactionClient, memberId: string) {
  const m = await tx.member.findUnique({ where: { id: memberId }, select: { status: true } });
  if (!m || m.status === 'INACTIVE' || m.status === 'FROZEN') return;
  const live = await tx.subscription.count({ where: { memberId, status: { in: ['ACTIVE', 'PENDING'] }, endDate: { gt: new Date() } } });
  await tx.member.update({ where: { id: memberId }, data: { status: live ? 'ACTIVE' : 'EXPIRED' } });
}

async function addPayment(tx: Prisma.TransactionClient, data: { memberId: string; subscriptionId: string; amount: number; method: MemberPayMethod; ref: string | null; note: string; actor: string }) {
  return tx.payment.create({
    data: {
      invoiceNumber: await generateUniqueInvoiceNumber(tx),
      memberId: data.memberId,
      subscriptionId: data.subscriptionId,
      amount: data.amount,
      paymentMethod: data.method,
      transactionRef: data.ref,
      status: 'COMPLETED',
      paymentDate: new Date(),
      notes: data.note,
      recordedByUserId: data.actor,
    },
  });
}

export async function renewMember(db: TenantPrismaClient, memberId: string, actor: string, body: Partial<RenewPayload>) {
  const member = await db.member.findUnique({ where: { id: memberId }, select: { id: true, firstName: true, lastName: true, status: true } });
  if (!member) throw new InputError('Member not found.', 404);
  // No plan given (e.g. dashboard "quick renew") → same plan as the latest period
  const planId = str(body.planId) || (await db.subscription.findFirst({ where: { memberId, status: { not: 'CANCELLED' } }, orderBy: { endDate: 'desc' }, select: { planId: true } }))?.planId || '';
  const plan = planId ? await db.membershipPlan.findUnique({ where: { id: planId } }) : null;
  if (!plan) throw new InputError('Choose a plan.', 400, 'planId');
  if (!plan.isActive) throw new InputError('That plan is disabled. Pick an active plan.', 400, 'planId');

  const today = dayStart(istDay(new Date()));
  let start = today;
  if (str(body.startDate)) start = parseDay(body.startDate, 'startDate');
  else {
    // default: continue right after the latest period if it hasn't ended yet
    const latest = await db.subscription.findFirst({ where: { memberId, status: { not: 'CANCELLED' } }, orderBy: { endDate: 'desc' }, select: { endDate: true } });
    if (latest && latest.endDate > today) start = dayStart(istDay(latest.endDate));
  }
  if (start.getTime() < today.getTime() - 30 * DAY) throw new InputError('A renewal can start at most 30 days ago.', 400, 'startDate');
  if (start.getTime() > today.getTime() + 180 * DAY) throw new InputError('Start within the next 6 months.', 400, 'startDate');
  const end = addMonths(start, plan.durationMonths);

  const overlap = await db.subscription.findFirst({
    where: { memberId, status: { not: 'CANCELLED' }, startDate: { lt: end }, endDate: { gt: start } },
    include: { plan: { select: { name: true } } },
  });
  if (overlap) {
    throw new InputError(`These dates overlap the ${overlap.plan.name} period (${nice(overlap.startDate)} – ${nice(overlap.endDate)}). Start on or after ${nice(overlap.endDate)}.`, 409, 'startDate');
  }

  const price = Number(plan.price);
  const discount = money(body.discount, 'discount', price);
  const total = r2(price - discount);
  const paid = money(body.paidAmount, 'paidAmount', total);
  const m = method(body.paymentMethod);
  const ref = str(body.paymentRef).slice(0, 80) || null;

  const sub = await db.$transaction(async (tx) => {
    const s = await tx.subscription.create({
      data: { memberId, planId: plan.id, startDate: start, endDate: end, status: 'ACTIVE', totalAmount: total, discountAmount: discount, paidAmount: paid, balanceAmount: r2(total - paid) },
    });
    if (paid > 0) await addPayment(tx, { memberId, subscriptionId: s.id, amount: paid, method: m, ref, note: `Renewal — ${plan.name}`, actor });
    if (member.status === 'INACTIVE' || member.status === 'FROZEN') await tx.member.update({ where: { id: memberId }, data: { status: 'ACTIVE' } });
    await syncMemberStatus(tx, memberId);
    return s;
  });
  return { id: sub.id, plan: plan.name, startDate: istDay(start), endDate: istDay(end), due: r2(total - paid) };
}

export async function collectPayment(db: TenantPrismaClient, memberId: string, subId: string, actor: string, body: Partial<CollectPayload>) {
  const s = await db.subscription.findFirst({ where: { id: subId, memberId }, include: { plan: { select: { name: true } } } });
  if (!s) throw new InputError('Membership period not found.', 404);
  if (s.status === 'CANCELLED') throw new InputError('This period was cancelled.', 409);
  const balance = Number(s.balanceAmount);
  const amount = money(body.amount, 'amount', balance, 1);
  const m = method(body.paymentMethod);
  const ref = str(body.paymentRef).slice(0, 80) || null;
  const note = str(body.note).slice(0, 200) || `Dues — ${s.plan.name}`;

  return db.$transaction(async (tx) => {
    // re-read inside the transaction so two quick clicks can't over-collect
    const fresh = await tx.subscription.findUniqueOrThrow({ where: { id: subId } });
    const bal = Number(fresh.balanceAmount);
    if (amount > bal + 1e-9) throw new InputError(`Only ₹${bal.toLocaleString('en-IN')} is due now.`, 409, 'amount');
    await tx.subscription.update({ where: { id: subId }, data: { paidAmount: r2(Number(fresh.paidAmount) + amount), balanceAmount: r2(bal - amount) } });
    const p = await addPayment(tx, { memberId, subscriptionId: subId, amount, method: m, ref, note, actor });
    return { id: p.id, invoiceNumber: p.invoiceNumber, amount, balance: r2(bal - amount) };
  });
}

export async function cancelPeriod(db: TenantPrismaClient, memberId: string, subId: string) {
  const s = await db.subscription.findFirst({ where: { id: subId, memberId }, include: { _count: { select: { payments: true } }, plan: { select: { name: true } } } });
  if (!s) throw new InputError('Membership period not found.', 404);
  if (s.status === 'CANCELLED') throw new InputError('Already cancelled.', 409);
  if (s._count.payments > 0 || Number(s.paidAmount) > 0) throw new InputError('Money has been collected on this period, so it can’t be cancelled.', 409, null, 'PERIOD_HAS_PAYMENTS');
  await db.$transaction(async (tx) => {
    await tx.subscription.update({ where: { id: subId }, data: { status: 'CANCELLED', balanceAmount: 0 } });
    await syncMemberStatus(tx, memberId);
  });
  return { id: subId, plan: s.plan.name };
}
