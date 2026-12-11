/**
 * Member profile actions beyond money: check-ins, freeze, free days, plan change,
 * trainer, health info, notes, body measurements and the activity history.
 *
 * Date rules: all "days" are India calendar days. Moving a period's end date always
 * moves every later period by the same number of days so periods never overlap.
 */
import type { Prisma } from '@tenantDB/index';
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { generateUniqueInvoiceNumber } from '@/utils/invoiceHelper';
import { InputError } from '@/lib/gymadmin/http';
import type { ChangePlanPayload, FreezePayload, HealthPayload, MeasurementPayload, MemberPayMethod } from '@/types/memberships';
import { addMonths } from './service';
import { getRules } from '@/lib/gymadmin/settings/service';

type Db = TenantPrismaClient | Prisma.TransactionClient;
const DAY = 86_400_000;
const r2 = (n: number) => Math.round(n * 100) / 100;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const today = () => dayStart(istDay(new Date()));
const nice = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const METHODS: MemberPayMethod[] = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'];

function parseDay(v: unknown, field: string) {
  const s = str(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(dayStart(s).getTime())) throw new InputError('Pick a valid date.', 400, field);
  return dayStart(s);
}
function int(v: unknown, field: string, min: number, max: number, label: string) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`${label} must be between ${min} and ${max}.`, 400, field);
  return n;
}

/* ───────── activity history ───────── */

export async function logActivity(db: Db, memberId: string, type: string, text: string, actorName?: string | null) {
  try {
    await db.memberActivity.create({ data: { memberId, type, text: text.slice(0, 300), actorName: actorName ?? null } });
  } catch {
    /* history must never break the action itself */
  }
}

/* ───────── check-ins ───────── */

/** Why this member can't check in today, or null when they can. */
export async function checkInBlock(db: Db, memberId: string): Promise<string | null> {
  const now = new Date();
  const m = await db.member.findUnique({ where: { id: memberId }, select: { status: true } });
  if (!m) return 'Member not found.';
  if (m.status === 'INACTIVE') return 'This member is marked inactive.';
  const t = today();
  const frozen = await db.membershipFreeze.findFirst({ where: { memberId, startDate: { lte: t }, endDate: { gte: t } }, select: { endDate: true } });
  if (frozen) return `Membership is frozen until ${nice(frozen.endDate)}.`;
  const rules = await getRules(db as TenantPrismaClient);
  const graceFrom = new Date(now.getTime() - rules.graceDays * DAY);
  const live = await db.subscription.findFirst({ where: { memberId, status: { not: 'CANCELLED' }, startDate: { lte: now }, endDate: { gt: graceFrom } }, select: { id: true } });
  if (!live) return 'No running plan — renew first.';
  if (rules.blockWithDues) {
    const due = await db.subscription.aggregate({ where: { memberId, status: { not: 'CANCELLED' }, balanceAmount: { gt: 0 } }, _sum: { balanceAmount: true } });
    const amt = Number(due._sum.balanceAmount ?? 0);
    if (amt > 0) return `₹${amt.toLocaleString('en-IN')} is due — collect it first.`;
  }
  return null;
}

const dayRange = (day: string) => ({ gte: dayStart(day), lt: new Date(dayStart(day).getTime() + DAY) });

/** Mark a visit for today (default) or a missed day in the last 6 weeks. */
export async function checkIn(db: TenantPrismaClient, memberId: string, actor: string, body: { day?: string }, via: 'desk' | 'trainer' = 'desk') {
  const todayKey = istDay(new Date());
  const day = str(body.day) || todayKey;
  const d = parseDay(day, 'day');
  if (day > todayKey) throw new InputError('You can’t add a check-in for a future day.', 400, 'day');
  if (d.getTime() < today().getTime() - 42 * DAY) throw new InputError('Only the last 6 weeks can be changed.', 400, 'day');
  if (day === todayKey) {
    const block = await checkInBlock(db, memberId);
    if (block) throw new InputError(block, 409, null, 'CHECKIN_BLOCKED');
  }
  const exists = await db.attendance.findFirst({ where: { memberId, checkIn: dayRange(day) }, select: { checkIn: true } });
  if (exists) throw new InputError(`Already checked in on ${nice(d)}.`, 409);
  const at = day === todayKey ? new Date() : new Date(`${day}T12:00:00+05:30`);
  const a = await db.attendance.create({ data: { memberId, date: at, checkIn: at, method: 'MANUAL', status: 'PRESENT', notes: day === todayKey ? null : 'Added later' } });
  await logActivity(db, memberId, 'checkin', day === todayKey ? (via === 'trainer' ? 'Checked in by their trainer' : 'Checked in at the front desk') : `Added a missed check-in for ${nice(d)}`, actor);
  return { id: a.id, checkIn: a.checkIn.toISOString(), day };
}

export async function removeCheckIn(db: TenantPrismaClient, memberId: string, actor: string, body: { day?: string }) {
  const day = str(body.day) || istDay(new Date());
  const d = parseDay(day, 'day');
  if (d.getTime() < today().getTime() - 42 * DAY) throw new InputError('Only the last 6 weeks can be changed.', 400, 'day');
  const r = await db.attendance.deleteMany({ where: { memberId, checkIn: dayRange(day) } });
  if (!r.count) throw new InputError('No check-in on that day.', 404);
  await logActivity(db, memberId, 'checkin_removed', `Removed the check-in for ${nice(d)}`, actor);
  return { day };
}

/* ───────── moving dates ───────── */

/** Push one period's end and every later live period by `days` (negative pulls back). */
async function shiftFrom(tx: Prisma.TransactionClient, memberId: string, subId: string, days: number) {
  const sub = await tx.subscription.findUniqueOrThrow({ where: { id: subId }, select: { endDate: true } });
  const ms = days * DAY;
  const later = await tx.subscription.findMany({ where: { memberId, id: { not: subId }, status: { not: 'CANCELLED' }, startDate: { gte: sub.endDate } }, select: { id: true, startDate: true, endDate: true } });
  await tx.subscription.update({ where: { id: subId }, data: { endDate: new Date(sub.endDate.getTime() + ms) } });
  for (const s of later) {
    await tx.subscription.update({ where: { id: s.id }, data: { startDate: new Date(s.startDate.getTime() + ms), endDate: new Date(s.endDate.getTime() + ms) } });
  }
}

async function runningPeriod(db: Db, memberId: string) {
  const now = new Date();
  return db.subscription.findFirst({ where: { memberId, status: { not: 'CANCELLED' }, startDate: { lte: now }, endDate: { gt: now } }, include: { plan: { select: { name: true } } } });
}

export async function freezeMembership(db: TenantPrismaClient, memberId: string, actor: string, body: Partial<FreezePayload>) {
  const start = parseDay(body.startDate, 'startDate');
  const end = parseDay(body.endDate, 'endDate');
  const t = today();
  if (start < t) throw new InputError('A freeze can’t start in the past.', 400, 'startDate');
  if (end < start) throw new InputError('End date must be on or after the start date.', 400, 'endDate');
  const days = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
  if (days > 90) throw new InputError('A freeze can be at most 90 days.', 400, 'endDate');
  const sub = await db.subscription.findFirst({
    where: { memberId, status: { not: 'CANCELLED' }, startDate: { lte: start }, endDate: { gt: start } },
    include: { plan: { select: { name: true } } },
  });
  if (!sub) throw new InputError('The member needs a plan running on the start date to freeze it.', 409, 'startDate');
  const clash = await db.membershipFreeze.findFirst({ where: { memberId, startDate: { lte: end }, endDate: { gte: start } } });
  if (clash) throw new InputError(`There’s already a freeze from ${nice(clash.startDate)} to ${nice(clash.endDate)}.`, 409, 'startDate');
  const reason = str(body.reason).slice(0, 200) || null;
  await db.$transaction(async (tx) => {
    await tx.membershipFreeze.create({ data: { memberId, subscriptionId: sub.id, startDate: start, endDate: end, days, reason, createdBy: actor } });
    await shiftFrom(tx, memberId, sub.id, days);
  });
  await logActivity(db, memberId, 'freeze', `Froze ${sub.plan.name} ${nice(start)} – ${nice(end)} (${days} days${reason ? `, ${reason}` : ''}). End date moved ${days} days later.`, actor);
  return { days };
}

/** End the current or upcoming freeze early; unused days come off the end date again. */
export async function endFreeze(db: TenantPrismaClient, memberId: string, actor: string) {
  const t = today();
  const f = await db.membershipFreeze.findFirst({ where: { memberId, endDate: { gte: t } }, orderBy: { startDate: 'asc' } });
  if (!f) throw new InputError('There’s no freeze to end.', 404);
  const cut = f.startDate > t ? f.startDate : t;
  const unused = Math.round((f.endDate.getTime() - cut.getTime()) / DAY) + 1;
  await db.$transaction(async (tx) => {
    if (cut.getTime() === f.startDate.getTime()) await tx.membershipFreeze.delete({ where: { id: f.id } });
    else await tx.membershipFreeze.update({ where: { id: f.id }, data: { endDate: new Date(cut.getTime() - DAY), days: f.days - unused } });
    await shiftFrom(tx, memberId, f.subscriptionId, -unused);
  });
  await logActivity(db, memberId, 'unfreeze', `Ended the freeze early — ${unused} unused day${unused === 1 ? '' : 's'} taken off the end date.`, actor);
  return { unused };
}

export async function addFreeDays(db: TenantPrismaClient, memberId: string, actor: string, body: { days?: unknown; reason?: unknown }) {
  const days = int(body.days, 'days', 1, 60, 'Days');
  const reason = str(body.reason).slice(0, 200);
  if (!reason) throw new InputError('Add a short reason so the team knows why.', 400, 'reason');
  const sub = await runningPeriod(db, memberId);
  if (!sub) throw new InputError('Free days can only be added to a running plan.', 409);
  await db.$transaction((tx) => shiftFrom(tx, memberId, sub.id, days));
  await logActivity(db, memberId, 'extend', `Added ${days} free day${days === 1 ? '' : 's'} to ${sub.plan.name} — ${reason}`, actor);
  return { days };
}

/** Switch the running plan from today. Unused paid value becomes a credit on the new plan. */
export async function changePlan(db: TenantPrismaClient, memberId: string, actor: string, actorId: string, body: Partial<ChangePlanPayload>) {
  const cur = await runningPeriod(db, memberId);
  if (!cur) throw new InputError('There’s no running plan to change. Use Renew instead.', 409);
  const upcoming = await db.subscription.findFirst({ where: { memberId, status: { not: 'CANCELLED' }, startDate: { gte: cur.endDate } } });
  if (upcoming) throw new InputError('A renewal is already booked after this plan. Cancel it first, or change the plan when it starts.', 409, 'planId');
  const plan = await db.membershipPlan.findUnique({ where: { id: str(body.planId) } });
  if (!plan || !plan.isActive) throw new InputError('Choose an active plan.', 400, 'planId');
  if (plan.id === cur.planId) throw new InputError('That’s the plan they’re already on.', 400, 'planId');

  const t = today();
  const credit = changeCredit(cur, t);
  const price = Number(plan.price);
  const extra = Number(body.discount ?? 0);
  if (!Number.isFinite(extra) || extra < 0) throw new InputError('Enter a valid discount.', 400, 'discount');
  const discount = r2(Math.min(price, credit.credit + extra));
  const total = r2(price - discount);
  const paid = Number(body.paidAmount ?? 0);
  if (!Number.isFinite(paid) || paid < 0 || paid > total + 1e-9) throw new InputError(`Enter an amount between ₹0 and ₹${total.toLocaleString('en-IN')}.`, 400, 'paidAmount');
  const method = METHODS.find((m) => m === str(body.paymentMethod).toUpperCase()) ?? 'CASH';
  const end = addMonths(t, plan.durationMonths);

  const r = await db.$transaction(async (tx) => {
    await tx.subscription.update({ where: { id: cur.id }, data: { endDate: t, status: 'EXPIRED', totalAmount: credit.closeTotal, balanceAmount: credit.closeBalance } });
    const s = await tx.subscription.create({
      data: { memberId, planId: plan.id, startDate: t, endDate: end, status: 'ACTIVE', totalAmount: total, discountAmount: discount, paidAmount: r2(paid), balanceAmount: r2(total - paid) },
    });
    if (paid > 0) {
      await tx.payment.create({
        data: { invoiceNumber: await generateUniqueInvoiceNumber(tx), memberId, subscriptionId: s.id, amount: r2(paid), paymentMethod: method, transactionRef: str(body.paymentRef).slice(0, 80) || null, status: 'COMPLETED', paymentDate: new Date(), notes: `Plan change — ${plan.name}`, recordedByUserId: actorId },
      });
    }
    await tx.member.update({ where: { id: memberId }, data: { status: 'ACTIVE' } });
    return { id: s.id, due: r2(total - paid) };
  });
  await logActivity(db, memberId, 'plan_change', `Changed plan ${cur.plan.name} → ${plan.name}${credit.credit > 0 ? ` with ₹${credit.credit.toLocaleString('en-IN')} credit` : ''}${paid > 0 ? `, collected ₹${paid.toLocaleString('en-IN')}` : ''}`, actor);
  return { ...r, plan: plan.name };
}

/** What switching today would do to the running period (shared with the preview). */
export function changeCredit(cur: { startDate: Date; endDate: Date; totalAmount: unknown; paidAmount: unknown }, t: Date) {
  const totalDays = Math.max(1, Math.round((cur.endDate.getTime() - cur.startDate.getTime()) / DAY));
  const usedDays = Math.min(totalDays, Math.max(0, Math.round((t.getTime() - cur.startDate.getTime()) / DAY)));
  const total = Number(cur.totalAmount);
  const paid = Number(cur.paidAmount);
  const used = r2((total * usedDays) / totalDays);
  return { usedDays, totalDays, usedValue: used, credit: r2(Math.max(0, paid - used)), closeTotal: r2(Math.max(used, paid)), closeBalance: r2(Math.max(0, used - paid)) };
}

/* ───────── people & info ───────── */

export async function setTrainer(db: TenantPrismaClient, memberId: string, actor: string, body: { trainerId?: unknown }) {
  const id = str(body.trainerId);
  let name = 'no trainer';
  if (id) {
    const t = await db.trainer.findUnique({ where: { id }, select: { name: true, status: true } });
    if (!t) throw new InputError('Trainer not found.', 404, 'trainerId');
    if (t.status !== 'ACTIVE') throw new InputError(`${t.name} isn’t active right now.`, 409, 'trainerId');
    name = t.name;
  }
  await db.member.update({ where: { id: memberId }, data: { assignedTrainerId: id || null } });
  await logActivity(db, memberId, 'trainer', id ? `Trainer set to ${name}` : 'Trainer removed', actor);
  return { trainer: id ? { id, name } : null };
}

export async function updateHealth(db: TenantPrismaClient, memberId: string, actor: string, body: Partial<HealthPayload>) {
  const phone = str(body.emergencyPhone).replace(/\s+/g, '');
  if (phone && !/^\+?\d{10,13}$/.test(phone)) throw new InputError('Enter a valid mobile number.', 400, 'emergencyPhone');
  await db.member.update({
    where: { id: memberId },
    data: {
      goal: str(body.goal).slice(0, 120) || null,
      medicalNotes: str(body.medicalNotes).slice(0, 500) || null,
      emergencyName: str(body.emergencyName).slice(0, 80) || null,
      emergencyPhone: phone || null,
    },
  });
  await logActivity(db, memberId, 'health', 'Updated health & emergency info', actor);
  return { ok: true };
}

export async function addNote(db: TenantPrismaClient, memberId: string, actor: string, body: { body?: unknown }, authorId?: string) {
  const text = str(body.body);
  if (!text) throw new InputError('Write something first.', 400, 'body');
  const n = await db.memberNote.create({ data: { memberId, body: text.slice(0, 1000), authorName: actor, authorId: authorId ?? null } });
  return { id: n.id };
}

export async function deleteNote(db: TenantPrismaClient, memberId: string, body: { noteId?: unknown }) {
  const r = await db.memberNote.deleteMany({ where: { id: str(body.noteId), memberId } });
  if (!r.count) throw new InputError('Note not found.', 404);
  return { ok: true };
}

const MEASURE: [keyof MeasurementPayload, string, number, number][] = [
  ['weightKg', 'Weight', 20, 300],
  ['bodyFat', 'Body fat', 2, 70],
  ['chestCm', 'Chest', 30, 250],
  ['waistCm', 'Waist', 30, 250],
  ['hipsCm', 'Hips', 30, 250],
  ['armsCm', 'Arms', 10, 100],
];

export async function addMeasurement(db: TenantPrismaClient, memberId: string, actor: string, body: Partial<MeasurementPayload>) {
  const day = str(body.date) || istDay(new Date());
  const d = parseDay(day, 'date');
  if (day > istDay(new Date())) throw new InputError('The date can’t be in the future.', 400, 'date');
  const data: Record<string, number | null> = {};
  for (const [k, label, min, max] of MEASURE) {
    const raw = body[k];
    if (raw === undefined || raw === null || raw === '') {
      data[k] = null;
      continue;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < min || n > max) throw new InputError(`${label} should be between ${min} and ${max}.`, 400, k);
    data[k] = Math.round(n * 10) / 10;
  }
  if (Object.values(data).every((v) => v === null)) throw new InputError('Enter at least one measurement.', 400, 'weightKg');
  const m = await db.memberMeasurement.create({ data: { memberId, date: d, ...data, note: str(body.note).slice(0, 200) || null } });
  await logActivity(db, memberId, 'measure', `Recorded measurements${data.weightKg ? ` — ${data.weightKg} kg` : ''}`, actor);
  return { id: m.id };
}

export async function deleteMeasurement(db: TenantPrismaClient, memberId: string, body: { measurementId?: unknown }) {
  const r = await db.memberMeasurement.deleteMany({ where: { id: str(body.measurementId), memberId } });
  if (!r.count) throw new InputError('Entry not found.', 404);
  return { ok: true };
}
