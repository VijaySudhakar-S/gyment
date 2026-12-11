/**
 * Trainers live in the gym's own (tenant) schema; their login is a GymUser(role TRAINER)
 * on a shared Gyment account. These functions keep both sides in step:
 *  - INACTIVE trainer  → login disabled;  ACTIVE / ON_LEAVE → login enabled
 *  - removing a trainer → their members become unassigned and the login is removed
 *  - name / mobile / email / password are only changed when the account is this gym's alone
 */
import { adminDB, type TenantPrismaClient } from '@/lib/db/prisma';
import { getGymEntitlements } from '@/lib/auth/entitlements';
import { limitNumber } from '@/constants/planFeatures';
import { phoneVariants } from '@/lib/gyms/validate';
import type { CreateTrainerPayload, TrainerCounts, TrainerItem, TrainerList, TrainerListQuery, TrainerOption, TrainerStatusKey, UpdateTrainerPayload } from '@/types/team';
import { TeamError, pageMeta } from './http';
import { cleanEmail, cleanName, cleanPhone, cleanText } from './validate';
import { isExclusiveToGym, resolveAccount, setPassword, sharedAccountIds, updateAccountProfile } from './accounts';

const STATUSES: TrainerStatusKey[] = ['ACTIVE', 'INACTIVE', 'ON_LEAVE'];
const loginStatus = (s: TrainerStatusKey) => (s === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');

type TrainerRow = Awaited<ReturnType<TenantPrismaClient['trainer']['findFirst']>> & { _count?: { assignedMembers: number } };

function view(t: NonNullable<TrainerRow>, login: Map<string, { role: string; status: string }>, shared: Set<string>): TrainerItem {
  const acc = t.userId ? login.get(t.userId) : undefined;
  const adminCoach = acc?.role === 'GYM_ADMIN';
  return {
    id: t.id,
    userId: t.userId ?? null,
    name: t.name,
    email: t.email && !t.email.endsWith('@gyment.internal') ? t.email : null,
    phone: t.phone,
    specialization: t.specialization ?? null,
    bio: t.bio ?? null,
    status: t.status as TrainerStatusKey,
    assignedMembersCount: t._count?.assignedMembers ?? 0,
    canLogin: !!acc && acc.status === 'ACTIVE',
    // an admin who also coaches changes their password in their own Settings
    canResetPassword: !!t.userId && !adminCoach && !shared.has(t.userId),
    adminCoach,
    joinedDate: new Date(t.joinedDate).toISOString(),
  };
}

/** Each trainer's login at this gym: a TRAINER login, or an admin who also coaches. */
async function loginMap(gymId: string, userIds: string[]) {
  if (!userIds.length) return new Map<string, { role: string; status: string }>();
  const rows = await adminDB.gymUser.findMany({ where: { gymId, userId: { in: userIds }, role: { in: ['TRAINER', 'GYM_ADMIN'] } }, select: { userId: true, status: true, role: true } });
  return new Map(rows.map((r) => [r.userId, { role: r.role, status: r.status }]));
}

/** User ids of this gym's admins (admins who also coach don't count toward the trainer limit). */
async function adminUserIds(gymId: string) {
  return (await adminDB.gymUser.findMany({ where: { gymId, role: 'GYM_ADMIN' }, select: { userId: true } })).map((r) => r.userId);
}

async function decorate(gymId: string, rows: NonNullable<TrainerRow>[]) {
  const ids = rows.map((r) => r.userId).filter((x): x is string => !!x);
  const [login, shared] = await Promise.all([loginMap(gymId, ids), sharedAccountIds(ids, gymId)]);
  return rows.map((r) => view(r, login, shared));
}

export async function assertTrainerLimit(db: TenantPrismaClient, gymId: string) {
  const ent = await getGymEntitlements(gymId);
  if (!ent) throw new TeamError('This gym has no active subscription.', 402, null, 'NO_SUBSCRIPTION');
  const max = limitNumber(ent.limits, 'Max Trainers');
  if (max === null) return;
  const admins = await adminUserIds(gymId);
  const current = await db.trainer.count({ where: { status: { not: 'INACTIVE' }, OR: [{ userId: null }, { userId: { notIn: admins } }] } });
  if (current >= max) throw new TeamError(`Your ${ent.planName} plan allows up to ${max} trainers. Upgrade the plan to add more.`, 403, null, 'PLAN_LIMIT_REACHED');
}

export async function listTrainers(db: TenantPrismaClient, gymId: string, q: Required<Pick<TrainerListQuery, 'status'>> & { search: string; page: number; pageSize: number }): Promise<TrainerList> {
  const digits = q.search.replace(/\D/g, '');
  const where = {
    ...(q.status !== 'all' ? { status: (q.status === 'on_leave' ? 'ON_LEAVE' : q.status.toUpperCase()) as TrainerStatusKey } : {}),
    ...(q.search
      ? {
          OR: [
            { name: { contains: q.search, mode: 'insensitive' as const } },
            { email: { contains: q.search, mode: 'insensitive' as const } },
            { specialization: { contains: q.search, mode: 'insensitive' as const } },
            ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
          ],
        }
      : {}),
  };
  const [total, grouped] = await Promise.all([db.trainer.count({ where }), db.trainer.groupBy({ by: ['status'], _count: { _all: true } })]);
  const meta = pageMeta(total, q.page, q.pageSize);
  const rows = await db.trainer.findMany({
    where,
    include: { _count: { select: { assignedMembers: true } } },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    skip: (meta.page - 1) * meta.pageSize,
    take: meta.pageSize,
  });
  const counts: TrainerCounts = { all: 0, active: 0, onLeave: 0, inactive: 0 };
  for (const g of grouped) {
    counts.all += g._count._all;
    if (g.status === 'ACTIVE') counts.active += g._count._all;
    else if (g.status === 'ON_LEAVE') counts.onLeave += g._count._all;
    else counts.inactive += g._count._all;
  }
  return { items: await decorate(gymId, rows), counts, ...meta };
}

export async function trainerOptions(db: TenantPrismaClient): Promise<TrainerOption[]> {
  const rows = await db.trainer.findMany({ where: { status: { not: 'INACTIVE' } }, select: { id: true, name: true, specialization: true, status: true }, orderBy: { name: 'asc' } });
  return rows.map((r) => ({ id: r.id, name: r.name, specialization: r.specialization ?? null, status: r.status as TrainerStatusKey }));
}

async function load(db: TenantPrismaClient, id: string) {
  const t = await db.trainer.findUnique({ where: { id }, include: { _count: { select: { assignedMembers: true } } } });
  if (!t) throw new TeamError('Trainer not found.', 404);
  return t;
}

export async function getTrainer(db: TenantPrismaClient, gymId: string, id: string) {
  return (await decorate(gymId, [await load(db, id)]))[0];
}

async function assertPhoneFree(db: TenantPrismaClient, phone: string, exceptId?: string) {
  const clash = await db.trainer.findFirst({ where: { phone: { in: phoneVariants(phone) }, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { name: true } });
  if (clash) throw new TeamError(`${clash.name} already uses this mobile number.`, 409, 'phone');
}

export async function createTrainer(db: TenantPrismaClient, gymId: string, body: CreateTrainerPayload) {
  const name = cleanName(body.name);
  const phone = cleanPhone(body.phone);
  const email = cleanEmail(body.email, { required: false });
  const specialization = cleanText(body.specialization, 60);
  const bio = cleanText(body.bio, 500);

  await assertTrainerLimit(db, gymId);
  await assertPhoneFree(db, phone);

  // 1) account + login (admin schema, one transaction)
  const { user, created, createdLogin } = await adminDB.$transaction(async (tx) => {
    const acc = await resolveAccount({ name, email, phone, password: body.password, confirmPassword: body.confirmPassword, fallbackEmail: `trainer.${phone}@gyment.internal` }, tx as typeof adminDB);
    const here = await tx.gymUser.findUnique({ where: { gymId_userId: { gymId, userId: acc.user.id } } });
    if (here && here.role !== 'TRAINER') {
      throw new TeamError(`${acc.user.name} is already on your staff as ${here.role === 'GYM_ADMIN' ? 'an admin' : 'front desk'}. One person can have one role per gym.`, 409, 'phone');
    }
    if (here) await tx.gymUser.update({ where: { id: here.id }, data: { status: 'ACTIVE' } });
    else await tx.gymUser.create({ data: { gymId, userId: acc.user.id, role: 'TRAINER', designation: 'Trainer', status: 'ACTIVE' } });
    return { ...acc, createdLogin: !here };
  });

  // 2) trainer profile (tenant schema). Undo step 1 if this fails, so nothing is left half-made.
  try {
    if (await db.trainer.findUnique({ where: { userId: user.id } })) throw new TeamError(`${user.name} is already a trainer here.`, 409, 'phone');
    const t = await db.trainer.create({
      data: { userId: user.id, name, email: email ?? null, phone, specialization, bio, status: 'ACTIVE' },
      include: { _count: { select: { assignedMembers: true } } },
    });
    return { trainer: (await decorate(gymId, [t]))[0], linkedExisting: !created };
  } catch (e) {
    if (createdLogin) await adminDB.gymUser.deleteMany({ where: { gymId, userId: user.id, role: 'TRAINER' } });
    if (created) await adminDB.user.delete({ where: { id: user.id } }).catch(() => undefined);
    throw e;
  }
}

export async function updateTrainer(db: TenantPrismaClient, gymId: string, id: string, body: UpdateTrainerPayload) {
  const t = await load(db, id);
  const name = body.name !== undefined ? cleanName(body.name) : undefined;
  const phone = body.phone !== undefined ? cleanPhone(body.phone) : undefined;
  const email = body.email !== undefined ? cleanEmail(body.email, { required: false }) : undefined;
  const status = body.status !== undefined ? (STATUSES.includes(body.status) ? body.status : null) : undefined;
  if (status === null) throw new TeamError('Choose a status.', 400, 'status');

  if (phone && phone !== t.phone) await assertPhoneFree(db, phone, t.id);
  if (status && status !== 'INACTIVE' && t.status === 'INACTIVE') await assertTrainerLimit(db, gymId);

  // account fields (only if this gym owns the account)
  if (t.userId) {
    const changes = {
      name: name && name !== t.name ? name : undefined,
      phone: phone && phone !== t.phone ? phone : undefined,
      email: email && email !== t.email ? email : undefined,
    };
    await updateAccountProfile(t.userId, gymId, changes);
  }

  const updated = await db.trainer.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(body.specialization !== undefined ? { specialization: cleanText(body.specialization, 60) } : {}),
      ...(body.bio !== undefined ? { bio: cleanText(body.bio, 500) } : {}),
      ...(status ? { status } : {}),
    },
    include: { _count: { select: { assignedMembers: true } } },
  });

  if (status && t.userId) {
    await adminDB.gymUser.updateMany({ where: { gymId, userId: t.userId, role: 'TRAINER' }, data: { status: loginStatus(status) } });
  }
  return (await decorate(gymId, [updated]))[0];
}

/** Remove the trainer: members become unassigned (FK SetNull) and the login is removed. */
export async function removeTrainer(db: TenantPrismaClient, gymId: string, id: string) {
  const t = await load(db, id);
  await db.trainer.delete({ where: { id } });
  if (t.userId) await adminDB.gymUser.deleteMany({ where: { gymId, userId: t.userId, role: 'TRAINER' } });
  return { id, name: t.name, unassignedMembers: t._count.assignedMembers };
}

export async function resetTrainerPassword(db: TenantPrismaClient, gymId: string, id: string, password: unknown, confirm: unknown) {
  const t = await load(db, id);
  if (!t.userId) throw new TeamError('This trainer has no login yet.', 409);
  if (!(await isExclusiveToGym(t.userId, gymId))) {
    throw new TeamError('This trainer also works at another gym on Gyment, so only they can change their password.', 403, null, 'SHARED_ACCOUNT');
  }
  await setPassword(t.userId, password, confirm);
  return { id };
}

/* ───────── admins who also coach ───────── */

/**
 * Turn "also works as a trainer" on or off for an admin. Same login — a trainer profile is linked to their account.
 * Off: the profile is removed and their members become unassigned. Doesn't count toward the plan's trainer limit.
 */
export async function setAdminCoach(db: TenantPrismaClient, gymId: string, gymUserId: string, on: boolean) {
  const gu = await adminDB.gymUser.findFirst({ where: { id: gymUserId, gymId }, include: { user: { select: { id: true, name: true, email: true, phone: true } } } });
  if (!gu) throw new TeamError('Team member not found.', 404);
  if (gu.role !== 'GYM_ADMIN') throw new TeamError('Only admins can also work as a trainer. Add front-desk staff as trainers separately.', 400);
  const existing = await db.trainer.findUnique({ where: { userId: gu.userId }, include: { _count: { select: { assignedMembers: true } } } });
  if (!on) {
    if (!existing) return { on: false, unassignedMembers: 0 };
    await db.trainer.delete({ where: { id: existing.id } });
    return { on: false, unassignedMembers: existing._count.assignedMembers };
  }
  if (existing) {
    if (existing.status === 'INACTIVE') await db.trainer.update({ where: { id: existing.id }, data: { status: 'ACTIVE' } });
    return { on: true, unassignedMembers: 0 };
  }
  const phone = gu.user.phone ? cleanPhone(gu.user.phone) : null;
  if (!phone) throw new TeamError('Add a 10-digit mobile number to this admin first — trainers need one.', 400, 'phone');
  await assertPhoneFree(db, phone);
  await db.trainer.create({
    data: { userId: gu.userId, name: gu.user.name, email: gu.user.email && !gu.user.email.endsWith('@gyment.internal') ? gu.user.email : null, phone, status: 'ACTIVE' },
  });
  return { on: true, unassignedMembers: 0 };
}

/** Which of these logins also coach (have a linked trainer profile). */
export async function coachUserIds(db: TenantPrismaClient, userIds: string[]) {
  if (!userIds.length) return new Set<string>();
  const rows = await db.trainer.findMany({ where: { userId: { in: userIds }, status: { not: 'INACTIVE' } }, select: { userId: true } });
  return new Set(rows.map((r) => r.userId!));
}
