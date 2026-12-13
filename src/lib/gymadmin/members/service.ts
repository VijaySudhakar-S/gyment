/**
 * Members (tenant schema): list with server-side filters, add with first plan + payment, edit profile, safe delete.
 *
 * "Current period" = the member's non-cancelled subscription that ends last.
 *   active    – current period ends in more than 7 days
 *   expiring  – ends within 7 days
 *   expired   – ended (or marked EXPIRED) and nothing newer
 *   no_plan   – never had a period
 *   inactive  – member marked INACTIVE / FROZEN (wins over the rest)
 */
import { linkMember, membersOnApp, unlinkMember } from '@/lib/member-app/directory';
import type { Prisma } from '@tenantDB/index';
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { getGymEntitlements } from '@/lib/auth/entitlements';
import { normalizePhone, phoneVariants } from '@/lib/gyms/validate';
import { generateUniqueInvoiceNumber } from '@/utils/invoiceHelper';
import type { CreateMemberPayload, GenderKey, MemberCounts, MemberList, MemberListItem, MemberListQuery, MemberStateKey, UpdateMemberPayload } from '@/types/memberships';
import { InputError, pageMeta } from '@/lib/gymadmin/http';
import { getRules } from '@/lib/gymadmin/settings/service';

const DAY = 86_400_000;
const SOON_DAYS_DEFAULT = 7;
const LIVE: Prisma.SubscriptionWhereInput = { status: { not: 'CANCELLED' } };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/* ───────── dates (India calendar days) ───────── */

/** 'YYYY-MM-DD' → that day 00:00 IST. */
function parseDay(v: unknown, field: string): Date {
  const s = str(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new InputError('Pick a valid date.', 400, field);
  const d = new Date(`${s}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) throw new InputError('Pick a valid date.', 400, field);
  return d;
}
const istToday = () => parseDay(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()), 'date');

/** start + n months, clamped to month end (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(start: Date, months: number) {
  const ist = new Date(start.getTime() + 330 * 60_000);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const day = Math.min(ist.getUTCDate(), lastDay);
  return new Date(Date.UTC(y, m, day) - 330 * 60_000);
}

/* ───────── list ───────── */

function stateWhere(state: MemberStateKey, now: Date, soonDays = SOON_DAYS_DEFAULT): Prisma.MemberWhereInput {
  const soon = new Date(now.getTime() + soonDays * DAY);
  const running = { status: { in: ['ACTIVE', 'EXPIRED'] as ('ACTIVE' | 'EXPIRED')[] } };
  switch (state) {
    case 'inactive':
      return { status: { in: ['INACTIVE', 'FROZEN'] } };
    case 'frozen':
      return { freezes: { some: { startDate: { lte: now }, endDate: { gte: new Date(now.getTime() - DAY) } } } };
    case 'no_plan':
      return { ...running, subscriptions: { none: LIVE } };
    case 'active':
      return { ...running, subscriptions: { some: { status: { in: ['ACTIVE', 'PENDING'] }, endDate: { gt: soon } } } };
    case 'expiring':
      return {
        ...running,
        AND: [
          { subscriptions: { some: { status: { in: ['ACTIVE', 'PENDING'] }, endDate: { gt: now, lte: soon } } } },
          { subscriptions: { none: { status: { in: ['ACTIVE', 'PENDING'] }, endDate: { gt: soon } } } },
        ],
      };
    case 'expired':
      return { ...running, AND: [{ subscriptions: { some: LIVE } }, { subscriptions: { none: { status: { in: ['ACTIVE', 'PENDING'] }, endDate: { gt: now } } } }] };
  }
}

function searchWhere(search: string): Prisma.MemberWhereInput {
  const tokens = search.split(/\s+/).filter(Boolean).slice(0, 4);
  return {
    AND: tokens.map((t) => {
      const digits = t.replace(/\D/g, '');
      return {
        OR: [
          { firstName: { contains: t, mode: 'insensitive' } },
          { lastName: { contains: t, mode: 'insensitive' } },
          { memberCode: { contains: t, mode: 'insensitive' } },
          { email: { contains: t, mode: 'insensitive' } },
          ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
        ],
      };
    }),
  };
}

export async function listMembers(
  db: TenantPrismaClient,
  q: Required<Pick<MemberListQuery, 'state' | 'dues' | 'workout' | 'app'>> & { planId: string; trainerId: string; search: string; page: number; pageSize: number },
  appCtx?: { gymId: string } | null,
): Promise<MemberList> {
  const now = new Date();
  const SOON_DAYS = (await getRules(db)).reminderDays;
  const filters: Prisma.MemberWhereInput[] = [];
  if (q.search) filters.push(searchWhere(q.search));
  if (q.planId) filters.push({ subscriptions: { some: { planId: q.planId, status: { in: ['ACTIVE', 'PENDING'] }, endDate: { gte: now } } } });
  if (q.trainerId) filters.push(q.trainerId === 'none' ? { assignedTrainerId: null } : { assignedTrainerId: q.trainerId });
  if (q.dues === 'yes') filters.push({ subscriptions: { some: { ...LIVE, balanceAmount: { gt: 0 } } } });
  if (q.workout === 'none') filters.push({ status: { not: 'INACTIVE' }, workoutPlans: { none: { isActive: true } } });
  // member app users live in the main database → turn them into an id list for this gym
  const onApp = appCtx ? await membersOnApp(appCtx.gymId) : null;
  const notOnAppWhere: Prisma.MemberWhereInput | null = onApp ? { status: { not: 'INACTIVE' }, id: { notIn: onApp } } : null;
  if (q.app === 'none' && notOnAppWhere) filters.push(notOnAppWhere);
  const base: Prisma.MemberWhereInput = filters.length ? { AND: filters } : {};
  const where: Prisma.MemberWhereInput = q.state === 'all' ? base : { AND: [base, stateWhere(q.state, now, SOON_DAYS)] };

  const states: MemberStateKey[] = ['active', 'expiring', 'expired', 'no_plan', 'inactive'];
  const [total, all, withDues, noWorkout, notOnApp, ...perState] = await Promise.all([
    db.member.count({ where }),
    db.member.count({ where: base }),
    db.member.count({ where: { AND: [base, { subscriptions: { some: { ...LIVE, balanceAmount: { gt: 0 } } } }] } }),
    db.member.count({ where: { AND: [base, { status: { not: 'INACTIVE' }, workoutPlans: { none: { isActive: true } } }] } }),
    notOnAppWhere ? db.member.count({ where: { AND: [base, notOnAppWhere] } }) : Promise.resolve(undefined),
    ...states.map((s) => db.member.count({ where: { AND: [base, stateWhere(s, now, SOON_DAYS)] } })),
  ]);
  const counts = { all, withDues, noWorkout, notOnApp, ...Object.fromEntries(states.map((s, i) => [s, perState[i]])) } as MemberCounts;

  const meta = pageMeta(total, q.page, q.pageSize);
  const rows = await db.member.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }],
    skip: (meta.page - 1) * meta.pageSize,
    take: meta.pageSize,
    include: {
      assignedTrainer: { select: { id: true, name: true } },
      subscriptions: { where: LIVE, orderBy: { endDate: 'desc' }, take: 1, include: { plan: { select: { id: true, name: true } } } },
      attendances: { orderBy: { checkIn: 'desc' }, take: 1, select: { checkIn: true } },
    },
  });

  const ids = rows.map((r) => r.id);
  const dues = ids.length ? await db.subscription.groupBy({ by: ['memberId'], where: { memberId: { in: ids }, ...LIVE, balanceAmount: { gt: 0 } }, _sum: { balanceAmount: true } }) : [];
  const dueMap = new Map(dues.map((d) => [d.memberId, Number(d._sum.balanceAmount ?? 0)]));

  const items: MemberListItem[] = rows.map((m) => {
    const sub = m.subscriptions[0];
    const daysLeft = sub ? Math.ceil((sub.endDate.getTime() - now.getTime()) / DAY) : null;
    let state: MemberStateKey;
    if (m.status === 'INACTIVE' || m.status === 'FROZEN') state = 'inactive';
    else if (!sub) state = 'no_plan';
    else if (sub.status === 'EXPIRED' || (daysLeft ?? 0) <= 0) state = 'expired';
    else if ((daysLeft ?? 0) <= SOON_DAYS) state = 'expiring';
    else state = 'active';
    return {
      id: m.id,
      memberCode: m.memberCode,
      name: `${m.firstName} ${m.lastName}`.trim(),
      phone: m.phone,
      email: m.email ?? null,
      gender: m.gender as GenderKey,
      state,
      plan: sub?.plan ? { id: sub.plan.id, name: sub.plan.name } : null,
      startDate: sub ? sub.startDate.toISOString() : null,
      endDate: sub ? sub.endDate.toISOString() : null,
      daysLeft,
      due: dueMap.get(m.id) ?? 0,
      trainer: m.assignedTrainer ? { id: m.assignedTrainer.id, name: m.assignedTrainer.name } : null,
      lastVisit: m.attendances[0]?.checkIn.toISOString() ?? null,
      joinedDate: m.joinedDate.toISOString(),
    };
  });
  return { items, counts, ...meta };
}

/* ───────── shared field cleaning ───────── */

function splitName(v: unknown) {
  const name = str(v).replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 80) throw new InputError('Enter the member’s name (2–80 characters).', 400, 'name');
  const [firstName, ...rest] = name.split(' ');
  return { firstName, lastName: rest.join(' ') };
}

function cleanGender(v: unknown): GenderKey {
  const g = str(v).toUpperCase();
  return g === 'FEMALE' ? 'FEMALE' : g === 'OTHER' ? 'OTHER' : 'MALE';
}

function cleanOptionalEmail(v: unknown) {
  const e = str(v).toLowerCase();
  if (!e) return null;
  if (!EMAIL_RE.test(e) || e.length > 160) throw new InputError('Enter a valid email or leave it empty.', 400, 'email');
  return e;
}

function cleanDob(v: unknown) {
  if (!str(v)) return null;
  const d = parseDay(v, 'dateOfBirth');
  if (d > istToday()) throw new InputError('Date of birth can’t be in the future.', 400, 'dateOfBirth');
  if (d.getTime() < new Date('1900-01-01').getTime()) throw new InputError('Check the date of birth.', 400, 'dateOfBirth');
  return d;
}

async function assertPhoneFree(db: TenantPrismaClient, phone: string, exceptId?: string) {
  const clash = await db.member.findFirst({ where: { phone: { in: phoneVariants(phone) }, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { firstName: true, lastName: true, memberCode: true } });
  if (clash) throw new InputError(`${`${clash.firstName} ${clash.lastName}`.trim()} (${clash.memberCode}) already uses this mobile number.`, 409, 'phone');
}

async function resolveTrainer(db: TenantPrismaClient, gymId: string, trainerId: unknown) {
  const id = str(trainerId);
  if (!id) return null;
  const ent = await getGymEntitlements(gymId);
  if (!ent?.enabledFeatures.trainer_workouts) throw new InputError(`Assigning trainers isn’t included in your ${ent?.planName || 'current'} plan.`, 403, 'trainerId', 'FEATURE_NOT_IN_PLAN');
  const t = await db.trainer.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!t) throw new InputError('That trainer no longer exists.', 400, 'trainerId');
  if (t.status === 'INACTIVE') throw new InputError('That trainer is inactive. Pick another one.', 400, 'trainerId');
  return t.id;
}

/** Next code like M0042 (based on the newest code, retried on clash). */
async function nextMemberCode(db: TenantPrismaClient, bump = 0) {
  const last = await db.member.findFirst({ where: { memberCode: { startsWith: 'M' } }, orderBy: { createdAt: 'desc' }, select: { memberCode: true } });
  const n = Number(last?.memberCode.replace(/\D/g, '') || 0);
  const total = await db.member.count();
  return `M${String(Math.max(n, total) + 1 + bump).padStart(4, '0')}`;
}

/* ───────── create ───────── */

export async function createMember(db: TenantPrismaClient, gymId: string, actorUserId: string, body: Partial<CreateMemberPayload>) {
  const { firstName, lastName } = splitName(body.name);
  const phone = normalizePhone(body.phone);
  if (!phone) throw new InputError('Enter a valid 10-digit mobile number.', 400, 'phone');
  const email = cleanOptionalEmail(body.email);
  const dob = cleanDob(body.dateOfBirth);
  const emergencyPhone = str(body.emergencyPhone) ? normalizePhone(body.emergencyPhone) : null;
  if (str(body.emergencyPhone) && !emergencyPhone) throw new InputError('Enter a valid emergency contact number.', 400, 'emergencyPhone');

  const today = istToday();
  const joined = str(body.joinDate) ? parseDay(body.joinDate, 'joinDate') : today;
  if (joined.getTime() > today.getTime()) throw new InputError('Join date can’t be in the future.', 400, 'joinDate');
  const start = str(body.startDate) ? parseDay(body.startDate, 'startDate') : joined;
  if (start < joined) throw new InputError('The plan can’t start before the join date.', 400, 'startDate');
  if (start.getTime() > today.getTime() + 60 * DAY) throw new InputError('The plan must start within the next 60 days.', 400, 'startDate');

  const plan = await db.membershipPlan.findUnique({ where: { id: str(body.planId) } });
  if (!plan) throw new InputError('Choose a membership plan.', 400, 'planId');
  if (!plan.isActive) throw new InputError('That plan is disabled. Pick an active plan.', 400, 'planId');

  const price = Number(plan.price);
  const fee = Number(plan.admissionFee ?? 0);
  const gross = price + fee;
  const discount = body.discount === undefined || body.discount === null ? 0 : Number(body.discount);
  if (!Number.isFinite(discount) || discount < 0 || discount > gross) throw new InputError(`Discount must be between ₹0 and ₹${gross.toLocaleString('en-IN')}.`, 400, 'discount');
  const total = Math.round((gross - discount) * 100) / 100;
  const paid = Number(body.paidAmount ?? 0);
  if (!Number.isFinite(paid) || paid < 0 || paid > total) throw new InputError(`Amount paid must be between ₹0 and ₹${total.toLocaleString('en-IN')}.`, 400, 'paidAmount');
  const method = (['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'] as const).find((m) => m === str(body.paymentMethod).toUpperCase()) ?? 'CASH';
  const ref = str(body.paymentRef).slice(0, 80) || null;

  await assertPhoneFree(db, phone);
  const trainerId = await resolveTrainer(db, gymId, body.trainerId);
  const end = addMonths(start, plan.durationMonths);

  for (let attempt = 0; attempt < 5; attempt++) {
    const memberCode = await nextMemberCode(db, attempt);
    try {
      const member = await db.$transaction(async (tx) => {
        const m = await tx.member.create({
          data: {
            memberCode,
            firstName,
            lastName,
            phone,
            email,
            gender: cleanGender(body.gender),
            dob,
            address: str(body.address).slice(0, 300) || null,
            notes: str(body.notes).slice(0, 1000) || null,
            emergencyName: str(body.emergencyName).slice(0, 80) || null,
            emergencyPhone,
            joinedDate: joined,
            status: 'ACTIVE',
            assignedTrainerId: trainerId,
          },
        });
        const sub = await tx.subscription.create({
          data: {
            memberId: m.id,
            planId: plan.id,
            startDate: start,
            endDate: end,
            status: 'ACTIVE',
            totalAmount: total,
            discountAmount: discount,
            paidAmount: paid,
            balanceAmount: Math.round((total - paid) * 100) / 100,
          },
        });
        if (paid > 0) {
          await tx.payment.create({
            data: {
              invoiceNumber: await generateUniqueInvoiceNumber(tx),
              memberId: m.id,
              subscriptionId: sub.id,
              amount: paid,
              paymentMethod: method,
              transactionRef: ref,
              status: 'COMPLETED',
              paymentDate: new Date(),
              notes: paid < total ? 'Part payment at joining' : 'Paid at joining',
              recordedByUserId: actorUserId,
            },
          });
        }
        return m;
      });
      await linkMember(gymId, member.id, phone);
      return { id: member.id, memberCode: member.memberCode, name: `${firstName} ${lastName}`.trim(), due: Math.round((total - paid) * 100) / 100 };
    } catch (e) {
      const err = e as { code?: string; meta?: { target?: string[] | string } };
      if (err.code === 'P2002' && String(err.meta?.target ?? '').includes('memberCode')) continue; // someone took the code — try the next
      throw e;
    }
  }
  throw new InputError('Could not create a member code. Please try again.', 409);
}

/* ───────── update (profile only) ───────── */

export async function updateMember(db: TenantPrismaClient, gymId: string, id: string, body: Partial<UpdateMemberPayload> & { trainer?: string }) {
  const m = await db.member.findUnique({ where: { id } });
  if (!m) throw new InputError('Member not found.', 404);
  const data: Prisma.MemberUpdateInput = {};

  if (body.name !== undefined) Object.assign(data, splitName(body.name));
  if (body.phone !== undefined) {
    const phone = normalizePhone(body.phone);
    if (!phone) throw new InputError('Enter a valid 10-digit mobile number.', 400, 'phone');
    if (phone !== m.phone) await assertPhoneFree(db, phone, id);
    data.phone = phone;
  }
  if (body.email !== undefined) data.email = cleanOptionalEmail(body.email);
  if (body.gender !== undefined) data.gender = cleanGender(body.gender);
  if (body.dateOfBirth !== undefined) data.dob = cleanDob(body.dateOfBirth);
  if (body.address !== undefined) data.address = str(body.address).slice(0, 300) || null;
  if (body.notes !== undefined) data.notes = str(body.notes).slice(0, 1000) || null;
  if (body.emergencyName !== undefined) data.emergencyName = str(body.emergencyName).slice(0, 80) || null;
  if (body.emergencyPhone !== undefined) {
    const p = str(body.emergencyPhone) ? normalizePhone(body.emergencyPhone) : null;
    if (str(body.emergencyPhone) && !p) throw new InputError('Enter a valid emergency contact number.', 400, 'emergencyPhone');
    data.emergencyPhone = p;
  }
  if (body.joinDate !== undefined && str(body.joinDate)) {
    const d = parseDay(body.joinDate, 'joinDate');
    if (d > istToday()) throw new InputError('Join date can’t be in the future.', 400, 'joinDate');
    data.joinedDate = d;
  }
  if (body.status !== undefined) data.status = body.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

  // trainerId (new) — or legacy `trainer` name from older screens
  if (body.trainerId !== undefined) {
    const t = await resolveTrainer(db, gymId, body.trainerId);
    data.assignedTrainer = t ? { connect: { id: t } } : { disconnect: true };
  } else if (body.trainer !== undefined) {
    if (!body.trainer || body.trainer === 'Not Assigned') data.assignedTrainer = { disconnect: true };
    else {
      const t = await db.trainer.findFirst({ where: { name: body.trainer }, select: { id: true } });
      if (t) data.assignedTrainer = { connect: { id: (await resolveTrainer(db, gymId, t.id))! } };
    }
  }

  const u = await db.member.update({ where: { id }, data });
  if (data.phone && u.phone !== m.phone) await linkMember(gymId, u.id, u.phone);
  return { id: u.id, name: `${u.firstName} ${u.lastName}`.trim() };
}

/* ───────── delete ───────── */

/** Only members with no payments can be deleted; otherwise mark inactive (keeps revenue history). */
export async function deleteMember(db: TenantPrismaClient, gymId: string, id: string) {
  const m = await db.member.findUnique({ where: { id }, select: { id: true, firstName: true, lastName: true, _count: { select: { payments: true } } } });
  if (!m) throw new InputError('Member not found.', 404);
  const name = `${m.firstName} ${m.lastName}`.trim();
  if (m._count.payments > 0) {
    throw new InputError(`${name} has payment records, so they can’t be deleted (your revenue reports need them). Mark them inactive instead.`, 409, null, 'MEMBER_HAS_PAYMENTS');
  }
  await db.$transaction(async (tx) => {
    await tx.attendance.deleteMany({ where: { memberId: id } });
    await tx.subscription.deleteMany({ where: { memberId: id } });
    await tx.member.delete({ where: { id } });
  });
  await unlinkMember(gymId, id);
  return { id, name };
}
