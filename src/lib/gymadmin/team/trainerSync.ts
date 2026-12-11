/**
 * Keeps the gym's tenant `Trainer` profile in step with a GymUser(role TRAINER) login
 * when the login is created or changed OUTSIDE the gym's Trainers page
 * (e.g. Super Admin → Users). The Trainers page itself uses lib/gymadmin/team/trainers.ts.
 */
import { getDBConnection } from '@/lib/db/prisma';
import { normalizePhone, phoneVariants } from '@/lib/gyms/validate';
import { BadRequestError, ConflictError } from '@/lib/errors';

interface AccountInfo {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

const realEmail = (e: string | null) => (e && !e.endsWith('@gyment.internal') ? e : null);

/** Throws if this account can't become a trainer at that gym (no/invalid mobile, or the mobile is used by another trainer). */
export async function assertCanBeTrainer(schemaName: string, account: AccountInfo) {
  const phone = normalizePhone(account.phone);
  if (!phone) throw new BadRequestError('A trainer needs a valid 10-digit mobile number. Add one to this user first.');
  const db = getDBConnection(schemaName);
  const clash = await db.trainer.findFirst({
    where: { phone: { in: phoneVariants(phone) }, NOT: { userId: account.id }, userId: { not: null } },
    select: { name: true },
  });
  if (clash) throw new ConflictError(`${clash.name} is already a trainer at this gym with this mobile number.`);
  return phone;
}

/** Create (or re-activate / re-link) the trainer profile for this login. */
export async function ensureTrainerProfile(schemaName: string, account: AccountInfo) {
  const phone = await assertCanBeTrainer(schemaName, account);
  const db = getDBConnection(schemaName);
  const mine = await db.trainer.findUnique({ where: { userId: account.id } });
  if (mine) {
    if (mine.status === 'INACTIVE') await db.trainer.update({ where: { id: mine.id }, data: { status: 'ACTIVE' } });
    return mine.id;
  }
  // A trainer profile with this mobile but no login (e.g. login removed earlier) → link it back
  const unlinked = await db.trainer.findFirst({ where: { phone: { in: phoneVariants(phone) }, userId: null } });
  if (unlinked) {
    await db.trainer.update({ where: { id: unlinked.id }, data: { userId: account.id, status: 'ACTIVE' } });
    return unlinked.id;
  }
  const t = await db.trainer.create({
    data: { userId: account.id, name: account.name, email: realEmail(account.email), phone, status: 'ACTIVE' },
  });
  return t.id;
}

/**
 * The login is no longer a trainer at this gym: remove the profile, exactly like
 * "Remove trainer" on the Trainers page (assigned members become unassigned).
 */
export async function removeTrainerProfile(schemaName: string, userId: string) {
  const db = getDBConnection(schemaName);
  await db.trainer.deleteMany({ where: { userId } });
}

/** Copy name / mobile / email changes made on the account to the trainer profile. */
export async function syncTrainerProfile(schemaName: string, account: AccountInfo) {
  const db = getDBConnection(schemaName);
  const t = await db.trainer.findUnique({ where: { userId: account.id } });
  if (!t) return;
  const phone = normalizePhone(account.phone);
  await db.trainer.update({
    where: { id: t.id },
    data: {
      name: account.name,
      ...(realEmail(account.email) ? { email: realEmail(account.email) } : {}),
      ...(phone && phone !== t.phone ? { phone } : {}),
    },
  });
}
