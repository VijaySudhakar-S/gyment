/**
 * Member directory: "which gyms does this mobile number belong to?"
 * Members live in each gym's own schema; this small index in the main database makes
 * member-app login a single lookup instead of searching every gym.
 *
 * Kept in sync on add / edit / delete / import. If a row is ever missing, login falls back
 * to searching the gyms once and fills the directory, so sign-in never fails because of it.
 */
import { adminDB, getDBConnection } from '@/lib/db/prisma';
import { normalizePhone, phoneVariants } from '@/lib/gyms/validate';
import LoggerInstance from '@loaders/logger';

const OPEN_GYM = { status: { in: ['ACTIVE', 'TRIAL'] as ('ACTIVE' | 'TRIAL')[] } };

/** Add or update one member's entry. Never throws — the directory must not break member saves. */
export async function linkMember(gymId: string, memberId: string, rawPhone: string) {
  const phone = normalizePhone(rawPhone);
  if (!phone) return;
  try {
    await adminDB.memberDirectory.upsert({
      where: { gymId_memberId: { gymId, memberId } },
      update: { phone },
      create: { gymId, memberId, phone },
      select: { id: true },
    });
  } catch (e) {
    LoggerInstance.error('Member directory link failed: %o', (e as Error)?.message || e);
  }
}

export async function unlinkMember(gymId: string, memberId: string) {
  try {
    await adminDB.memberDirectory.deleteMany({ where: { gymId, memberId } });
    await adminDB.memberInvite.deleteMany({ where: { gymId, memberId } });
  } catch (e) {
    LoggerInstance.error('Member directory unlink failed: %o', (e as Error)?.message || e);
  }
}

export interface DirectoryEntry {
  gymId: string;
  memberId: string;
  appAccess: boolean;
  gym: { id: string; name: string; city: string | null; location: string; schemaName: string; status: string };
}

const entrySelect = {
  gymId: true,
  memberId: true,
  appAccess: true,
  gym: { select: { id: true, name: true, city: true, location: true, schemaName: true, status: true } },
} as const;

/** Gyms (open ones) this mobile belongs to. Falls back to a one-time search if the directory has nothing. */
export async function gymsForPhone(rawPhone: string): Promise<DirectoryEntry[]> {
  const phone = normalizePhone(rawPhone);
  if (!phone) return [];
  const rows = await adminDB.memberDirectory.findMany({ where: { phone, gym: OPEN_GYM }, select: entrySelect, orderBy: { createdAt: 'asc' } });
  if (rows.length) return rows;

  // safety net: the directory may be missing this person (old data, a failed sync)
  const gyms = await adminDB.gym.findMany({ where: OPEN_GYM, select: { id: true, schemaName: true } });
  for (const g of gyms) {
    try {
      const m = await getDBConnection(g.schemaName).member.findFirst({ where: { phone: { in: phoneVariants(phone) } }, select: { id: true } });
      if (m) await linkMember(g.id, m.id, phone);
    } catch {
      /* skip a gym whose schema can't be reached */
    }
  }
  return adminDB.memberDirectory.findMany({ where: { phone, gym: OPEN_GYM }, select: entrySelect, orderBy: { createdAt: 'asc' } });
}

/** Rebuild the directory from every gym (run once after deploying; safe to run again). */
export async function backfillDirectory() {
  const gyms = await adminDB.gym.findMany({ select: { id: true, name: true, schemaName: true } });
  let linked = 0;
  for (const g of gyms) {
    try {
      const members = await getDBConnection(g.schemaName).member.findMany({ select: { id: true, phone: true } });
      for (const m of members) {
        await linkMember(g.id, m.id, m.phone);
        linked++;
      }
    } catch (e) {
      LoggerInstance.error(`Directory backfill skipped ${g.name}: %o`, (e as Error)?.message || e);
    }
  }
  return { gyms: gyms.length, linked };
}

/** Member-app status per member (for the gym's member list / profile). */
export async function appStatusFor(gymId: string, memberIds: string[]) {
  if (!memberIds.length) return new Map<string, { joinedAt: Date | null; lastSeenAt: Date | null; invitedAt: Date | null; appAccess: boolean }>();
  const rows = await adminDB.memberDirectory.findMany({
    where: { gymId, memberId: { in: memberIds } },
    select: { memberId: true, joinedAt: true, lastSeenAt: true, invitedAt: true, appAccess: true },
  });
  return new Map(rows.map((r) => [r.memberId, r]));
}

/** Member ids in this gym who have set up the app (PIN set, access on). */
export async function membersOnApp(gymId: string): Promise<string[]> {
  const rows = await adminDB.memberDirectory.findMany({ where: { gymId, appAccess: true, pinHash: { not: null } }, select: { memberId: true } });
  return rows.map((r) => r.memberId);
}
