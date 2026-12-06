/**
 * Gyment accounts (admin `User` table) shared by staff and trainers.
 *
 * One person = one account, which can belong to several gyms (GymUser rows).
 * A gym may only change an account's name / mobile / password when the account
 * belongs to that gym alone — otherwise another gym's admin could take it over.
 */
import bcrypt from 'bcryptjs';
import { adminDB } from '@/lib/db/prisma';
import { phoneVariants } from '@/lib/gyms/validate';
import type { AccountCheck, StaffRoleKey } from '@/types/team';
import { TeamError } from './http';
import { cleanNewPassword } from './validate';

type Db = typeof adminDB;

export async function findByEmail(email: string, db: Db = adminDB) {
  return db.user.findUnique({ where: { email } });
}

export async function findByPhone(phone: string, db: Db = adminDB) {
  return db.user.findFirst({ where: { phone: { in: phoneVariants(phone) } } });
}

/**
 * Find the account for this email/phone, or create it.
 * - email and phone pointing at two different accounts → conflict
 * - existing account → linked as-is (its password is never changed here)
 * - new account → password required
 */
export async function resolveAccount(
  input: { name: string; email: string | null; phone: string; password?: unknown; confirmPassword?: unknown; fallbackEmail?: string },
  db: Db = adminDB,
) {
  const byEmail = input.email ? await findByEmail(input.email, db) : null;
  const byPhone = await findByPhone(input.phone, db);
  if (byEmail && byPhone && byEmail.id !== byPhone.id) {
    throw new TeamError('This email and this mobile number belong to two different accounts.', 409, 'phone');
  }
  const existing = byEmail ?? byPhone;
  if (existing) {
    if (existing.status !== 'ACTIVE') throw new TeamError('That account is deactivated. Ask Gyment support to reactivate it.', 409, 'email');
    return { user: existing, created: false };
  }
  const password = cleanNewPassword(input.password, input.confirmPassword);
  const email = input.email ?? input.fallbackEmail;
  if (!email) throw new TeamError('Enter an email address.', 400, 'email');
  const user = await db.user.create({
    data: { name: input.name, email, phone: input.phone, passwordHash: await bcrypt.hash(password, 12), status: 'ACTIVE' },
  });
  return { user, created: true };
}

/** True when the account has no other gym. */
export async function isExclusiveToGym(userId: string, gymId: string, db: Db = adminDB) {
  const other = await db.gymUser.count({ where: { userId, gymId: { not: gymId } } });
  return other === 0;
}

/** Which of these accounts also belong to another gym (one query for a whole page). */
export async function sharedAccountIds(userIds: string[], gymId: string, db: Db = adminDB) {
  if (!userIds.length) return new Set<string>();
  const rows = await db.gymUser.findMany({ where: { userId: { in: userIds }, gymId: { not: gymId } }, select: { userId: true } });
  return new Set(rows.map((r) => r.userId));
}

export async function setPassword(userId: string, password: unknown, confirm: unknown, db: Db = adminDB) {
  const pw = cleanNewPassword(password, confirm);
  await db.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(pw, 12) } });
}

/** Update name/phone on the account, only if it belongs to this gym alone. */
export async function updateAccountProfile(userId: string, gymId: string, data: { name?: string; phone?: string; email?: string | null }, db: Db = adminDB) {
  const patch: { name?: string; phone?: string; email?: string } = {};
  if (data.name) patch.name = data.name;
  if (data.phone) patch.phone = data.phone;
  if (data.email) patch.email = data.email;
  if (!Object.keys(patch).length) return;
  if (!(await isExclusiveToGym(userId, gymId, db))) {
    throw new TeamError('This person also works at another gym on Gyment, so only they can change their name, email or mobile.', 403, 'name', 'SHARED_ACCOUNT');
  }
  if (patch.phone) {
    const other = await findByPhone(patch.phone, db);
    if (other && other.id !== userId) throw new TeamError('Another account already uses this mobile number.', 409, 'phone');
  }
  if (patch.email) {
    const other = await findByEmail(patch.email, db);
    if (other && other.id !== userId) throw new TeamError('Another account already uses this email.', 409, 'email');
  }
  await db.user.update({ where: { id: userId }, data: patch });
}

/** For the "Add" forms: does an account already exist? (No other gym names are revealed.) */
export async function checkAccount(gymId: string, email: string | null, phone: string | null): Promise<AccountCheck> {
  const user = (email ? await findByEmail(email) : null) ?? (phone ? await findByPhone(phone) : null);
  if (!user) return { exists: false, inThisGym: false, roleHere: null, name: null, phone: null };
  const here = await adminDB.gymUser.findUnique({ where: { gymId_userId: { gymId, userId: user.id } }, select: { role: true } });
  return {
    exists: true,
    inThisGym: !!here,
    roleHere: (here?.role as StaffRoleKey | 'TRAINER' | undefined) ?? null,
    name: user.name,
    phone: user.phone ?? null,
  };
}
