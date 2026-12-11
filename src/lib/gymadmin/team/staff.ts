/**
 * Staff = people who log in to the gym portal as GYM_ADMIN or RECEPTIONIST.
 * (Trainers also have a GymUser row, but they are managed on the Trainers page.)
 *
 * Safety rules
 *  - only GYM_ADMINs call these (withGymRole)
 *  - you can't change your own role/status or remove yourself
 *  - the gym owner (isPrimary) can't be demoted, disabled or removed
 *  - a gym always keeps at least one active admin
 *  - plan limits apply when adding AND when re-activating
 */
import { Prisma } from '@adminDB/index';
import { adminDB } from '@/lib/db/prisma';
import { getGymEntitlements } from '@/lib/auth/entitlements';
import { limitNumber, type LimitKey } from '@/constants/planFeatures';
import type { CreateStaffPayload, StaffCounts, StaffList, StaffListQuery, StaffMember, StaffRoleKey, UpdateStaffPayload } from '@/types/team';
import { TeamError, pageMeta } from './http';
import { cleanEmail, cleanName, cleanPhone, cleanText } from './validate';
import { isExclusiveToGym, resolveAccount, setPassword, sharedAccountIds, updateAccountProfile } from './accounts';

const STAFF_ROLES: StaffRoleKey[] = ['GYM_ADMIN', 'RECEPTIONIST'];
const LIMIT_KEY: Record<StaffRoleKey, LimitKey> = { GYM_ADMIN: 'Max Admins', RECEPTIONIST: 'Max Receptionists' };
const NOUN: Record<StaffRoleKey, string> = { GYM_ADMIN: 'admins', RECEPTIONIST: 'front-desk staff' };

const include = { user: { select: { id: true, name: true, email: true, phone: true, lastLogin: true } } } as const;
type Row = Prisma.GymUserGetPayload<{ include: typeof include }>;

function view(r: Row, meId: string, shared: Set<string>): StaffMember {
  return {
    id: r.id,
    userId: r.userId,
    name: r.user.name,
    email: r.user.email,
    phone: r.user.phone ?? '',
    role: r.role as StaffRoleKey,
    designation: r.designation ?? null,
    status: r.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
    isOwner: r.isPrimary,
    isYou: r.userId === meId,
    canResetPassword: !shared.has(r.userId) && r.userId !== meId && !r.isPrimary,
    lastLogin: r.user.lastLogin ? r.user.lastLogin.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function assertStaffLimit(gymId: string, role: StaffRoleKey) {
  const ent = await getGymEntitlements(gymId);
  if (!ent) throw new TeamError('This gym has no active subscription.', 402, null, 'NO_SUBSCRIPTION');
  const max = limitNumber(ent.limits, LIMIT_KEY[role]);
  if (max === null) return;
  const current = await adminDB.gymUser.count({ where: { gymId, role, status: 'ACTIVE' } });
  if (current >= max) {
    throw new TeamError(`Your ${ent.planName} plan allows up to ${max} ${NOUN[role]}. Upgrade the plan to add more.`, 403, null, 'PLAN_LIMIT_REACHED');
  }
}

export async function listStaff(gymId: string, meId: string, q: Required<Pick<StaffListQuery, 'status' | 'role'>> & { search: string; page: number; pageSize: number }): Promise<StaffList> {
  const base: Prisma.GymUserWhereInput = { gymId, role: { in: STAFF_ROLES } };
  const where: Prisma.GymUserWhereInput = {
    ...base,
    ...(q.role !== 'all' ? { role: q.role } : {}),
    ...(q.status !== 'all' ? { status: q.status === 'active' ? 'ACTIVE' : { not: 'ACTIVE' } } : {}),
    ...(q.search
      ? {
          OR: [
            { user: { name: { contains: q.search, mode: 'insensitive' } } },
            { user: { email: { contains: q.search, mode: 'insensitive' } } },
            { user: { phone: { contains: q.search.replace(/\D/g, '') || q.search } } },
            { designation: { contains: q.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [total, grouped] = await Promise.all([
    adminDB.gymUser.count({ where }),
    adminDB.gymUser.groupBy({ by: ['role', 'status'], where: base, _count: { _all: true } }),
  ]);
  const meta = pageMeta(total, q.page, q.pageSize);
  const rows = await adminDB.gymUser.findMany({
    where,
    include,
    // owner first, then admins, then newest
    orderBy: [{ isPrimary: 'desc' }, { role: 'asc' }, { createdAt: 'desc' }],
    skip: (meta.page - 1) * meta.pageSize,
    take: meta.pageSize,
  });
  const shared = await sharedAccountIds(rows.map((r) => r.userId), gymId);

  const counts: StaffCounts = { all: 0, active: 0, inactive: 0, admins: 0, frontDesk: 0 };
  for (const g of grouped) {
    const n = g._count._all;
    // all/active/inactive follow the role tab; admins/frontDesk always cover everyone
    if (q.role === 'all' || g.role === q.role) {
      counts.all += n;
      if (g.status === 'ACTIVE') counts.active += n;
      else counts.inactive += n;
    }
    if (g.role === 'GYM_ADMIN') counts.admins += n;
    else counts.frontDesk += n;
  }
  return { items: rows.map((r) => view(r, meId, shared)), counts, ...meta };
}

async function loadStaff(gymId: string, id: string) {
  const row = await adminDB.gymUser.findFirst({ where: { id, gymId }, include });
  if (!row) throw new TeamError('Staff member not found.', 404);
  if (row.role === 'TRAINER') throw new TeamError('This person is a trainer — manage them on the Trainers page.', 409);
  return row;
}

async function assertKeepsAnAdmin(gymId: string, excludingId: string) {
  const others = await adminDB.gymUser.count({ where: { gymId, role: 'GYM_ADMIN', status: 'ACTIVE', id: { not: excludingId } } });
  if (others === 0) throw new TeamError('Your gym needs at least one active admin.', 409);
}

export async function getStaff(gymId: string, meId: string, id: string) {
  const row = await loadStaff(gymId, id);
  return view(row, meId, (await isExclusiveToGym(row.userId, gymId)) ? new Set() : new Set([row.userId]));
}

export async function createStaff(gymId: string, meId: string, body: CreateStaffPayload) {
  const role = STAFF_ROLES.includes(body.role) ? body.role : null;
  if (!role) throw new TeamError('Choose a role.', 400, 'role');
  const name = cleanName(body.name);
  const email = cleanEmail(body.email)!;
  const phone = cleanPhone(body.phone);
  const designation = cleanText(body.designation, 60);

  await assertStaffLimit(gymId, role);

  return adminDB.$transaction(async (tx) => {
    const { user, created } = await resolveAccount({ name, email, phone, password: body.password, confirmPassword: body.confirmPassword }, tx as typeof adminDB);
    const here = await tx.gymUser.findUnique({ where: { gymId_userId: { gymId, userId: user.id } } });
    if (here) {
      const where = here.role === 'TRAINER' ? 'as a trainer' : here.role === 'GYM_ADMIN' ? 'as an admin' : 'on the front desk';
      throw new TeamError(`${user.name} is already on your team ${where}.`, 409, 'email');
    }
    const row = await tx.gymUser.create({ data: { gymId, userId: user.id, role, designation, status: 'ACTIVE' }, include });
    return { member: view(row, meId, created ? new Set() : new Set([user.id])), linkedExisting: !created };
  });
}

export async function updateStaff(gymId: string, meId: string, id: string, body: UpdateStaffPayload) {
  const row = await loadStaff(gymId, id);
  const isMe = row.userId === meId;

  const role = body.role !== undefined ? (STAFF_ROLES.includes(body.role) ? body.role : null) : undefined;
  if (role === null) throw new TeamError('Choose a role.', 400, 'role');
  const status = body.status !== undefined ? (body.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE') : undefined;

  const roleChanges = role !== undefined && role !== row.role;
  const statusChanges = status !== undefined && status !== row.status;

  if ((roleChanges || statusChanges) && isMe) throw new TeamError('You can’t change your own role or status.', 403, roleChanges ? 'role' : null);
  if ((roleChanges || statusChanges) && row.isPrimary) throw new TeamError('The gym owner’s role and status can’t be changed.', 403, roleChanges ? 'role' : null);
  if (row.role === 'GYM_ADMIN' && row.status === 'ACTIVE' && ((roleChanges && role !== 'GYM_ADMIN') || (statusChanges && status !== 'ACTIVE'))) {
    await assertKeepsAnAdmin(gymId, row.id);
  }
  // Re-activating, or moving an active person into a role with a limit, uses up a seat
  const targetRole = (role ?? row.role) as StaffRoleKey;
  const targetActive = (status ?? row.status) === 'ACTIVE';
  if (targetActive && (statusChanges || roleChanges)) await assertStaffLimit(gymId, targetRole);

  const name = body.name !== undefined ? cleanName(body.name) : undefined;
  const phone = body.phone !== undefined ? cleanPhone(body.phone) : undefined;
  if ((name && name !== row.user.name) || (phone && phone !== row.user.phone)) {
    await updateAccountProfile(row.userId, gymId, { name: name !== row.user.name ? name : undefined, phone: phone !== row.user.phone ? phone : undefined });
  }

  const updated = await adminDB.gymUser.update({
    where: { id: row.id },
    data: {
      ...(role !== undefined ? { role } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(body.designation !== undefined ? { designation: cleanText(body.designation, 60) } : {}),
    },
    include,
  });
  return view(updated, meId, (await isExclusiveToGym(row.userId, gymId)) ? new Set() : new Set([row.userId]));
}

/** Remove from this gym (the person's Gyment account stays). */
export async function removeStaff(gymId: string, meId: string, id: string) {
  const row = await loadStaff(gymId, id);
  if (row.userId === meId) throw new TeamError('You can’t remove yourself.', 403);
  if (row.isPrimary) throw new TeamError('The gym owner can’t be removed.', 403);
  if (row.role === 'GYM_ADMIN' && row.status === 'ACTIVE') await assertKeepsAnAdmin(gymId, row.id);
  await adminDB.gymUser.delete({ where: { id: row.id } });
  return { id: row.id, name: row.user.name };
}

export async function resetStaffPassword(gymId: string, meId: string, id: string, password: unknown, confirm: unknown) {
  const row = await loadStaff(gymId, id);
  if (row.userId === meId) throw new TeamError('Change your own password from Settings.', 403);
  if (row.isPrimary) throw new TeamError('Only the owner can change the owner’s password.', 403);
  if (!(await isExclusiveToGym(row.userId, gymId))) {
    throw new TeamError('This person also works at another gym on Gyment, so only they can change their password.', 403, null, 'SHARED_ACCOUNT');
  }
  await setPassword(row.userId, password, confirm);
  return { id: row.id };
}
