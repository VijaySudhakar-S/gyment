/**
 * Member app sign-in without SMS:
 *  - the gym sends a one-time WhatsApp link → the member sets a 6-digit PIN
 *  - after that: mobile + PIN; if they belong to several gyms they pick one
 * Each gym keeps its own PIN for the member (copied when the member proves their existing PIN),
 * so a gym can reset the PIN for its own app only — never for another gym.
 */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { adminDB, getDBConnection } from '@/lib/db/prisma';
import { generateLoginToken } from '@/lib/auth/jwt';
import { getGymEntitlements } from '@/lib/auth/entitlements';
import { normalizePhone } from '@/lib/gyms/validate';
import { gymsForPhone, linkMember, type DirectoryEntry } from './directory';
import type { MemberGymChoice, MemberInviteInfo, MemberLoginResult, MemberSession } from '@/types/memberApp';

export class MemberAuthError extends Error {
  constructor(message: string, public http = 400, public field: string | null = null, public code: string | null = null) {
    super(message);
  }
}

const PIN_RE = /^\d{6}$/;
const LOCK_AFTER = 5;
const LOCK_MS = 15 * 60 * 1000;
const INVITE_DAYS = 7;
const sha = (t: string) => crypto.createHash('sha256').update(t).digest('hex');
const place = (g: DirectoryEntry['gym']) => g.city || g.location || '';
const weakPin = (pin: string) => /^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin);

function checkNewPin(pin: unknown, confirm: unknown) {
  const p = typeof pin === 'string' ? pin : '';
  if (!PIN_RE.test(p)) throw new MemberAuthError('Your PIN must be 6 digits.', 400, 'pin');
  if (weakPin(p)) throw new MemberAuthError('That PIN is too easy to guess. Try a different one.', 400, 'pin');
  if (confirm !== undefined && confirm !== p) throw new MemberAuthError('The two PINs don’t match.', 400, 'confirmPin');
  return p;
}

/* ── wrong-PIN guard per mobile ── */
async function assertNotLocked(phone: string) {
  const g = await adminDB.memberLogin.findUnique({ where: { phone }, select: { lockedUntil: true } });
  if (g?.lockedUntil && g.lockedUntil > new Date()) {
    const mins = Math.max(1, Math.ceil((g.lockedUntil.getTime() - Date.now()) / 60000));
    throw new MemberAuthError(`Too many wrong PINs. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`, 429, 'pin', 'LOCKED');
  }
}
async function wrongPin(phone: string) {
  const g = await adminDB.memberLogin.upsert({ where: { phone }, update: { failedCount: { increment: 1 } }, create: { phone, failedCount: 1 }, select: { failedCount: true } });
  if (g.failedCount >= LOCK_AFTER) {
    await adminDB.memberLogin.update({ where: { phone }, data: { failedCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } });
  }
}
async function clearGuard(phone: string) {
  await adminDB.memberLogin.updateMany({ where: { phone }, data: { failedCount: 0, lockedUntil: null } });
}

/** Issue a session for one gym (checks the gym's plan has the member app). */
async function sessionFor(gymId: string, memberId: string, demo = false): Promise<MemberSession> {
  const gym = await adminDB.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true, schemaName: true, status: true } });
  if (!gym || gym.status === 'SUSPENDED' || gym.status === 'INACTIVE') throw new MemberAuthError('This gym isn’t available right now. Please contact the front desk.', 403);
  const ent = await getGymEntitlements(gym.id);
  if (!ent?.enabledFeatures.member_app) throw new MemberAuthError('Your gym hasn’t turned on the member app.', 403, null, 'FEATURE_NOT_IN_PLAN');
  const m = await getDBConnection(gym.schemaName).member.findUnique({ where: { id: memberId }, select: { id: true, firstName: true, lastName: true, email: true, memberCode: true } });
  if (!m) throw new MemberAuthError('We couldn’t find your membership. Please contact the front desk.', 404);
  const name = `${m.firstName} ${m.lastName}`.trim();
  const t = generateLoginToken({ id: m.id, email: m.email || `${m.memberCode}@member.gyment`, name, domain: gym.id, role: 'MEMBER', ...(demo ? { demo: true } : {}) });
  await adminDB.memberDirectory.updateMany({ where: { gymId, memberId }, data: { lastSeenAt: new Date() } });
  return { token: t.token, refreshToken: t.refreshtoken, member: { id: m.id, firstName: m.firstName, name, gymId: gym.id, gymName: gym.name } };
}

/** Old gym-set PINs (before the directory) still work once, then move into the directory. */
async function migrateOldPin(e: DirectoryEntry, pin: string) {
  try {
    const m = await getDBConnection(e.gym.schemaName).member.findUnique({ where: { id: e.memberId }, select: { appPinHash: true } });
    if (m?.appPinHash && (await bcrypt.compare(pin, m.appPinHash))) {
      await adminDB.memberDirectory.updateMany({ where: { gymId: e.gymId, memberId: e.memberId }, data: { pinHash: m.appPinHash, joinedAt: new Date() } });
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

/** Mobile + PIN. Several gyms with this PIN → ask which one (unless gymId is given). */
export async function memberLogin(rawPhone: unknown, rawPin: unknown, gymId?: unknown): Promise<MemberLoginResult> {
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new MemberAuthError('Enter your 10-digit mobile number.', 400, 'phone');
  const pin = typeof rawPin === 'string' ? rawPin : '';
  if (!PIN_RE.test(pin)) throw new MemberAuthError('Enter your 6-digit PIN.', 400, 'pin');
  await assertNotLocked(phone);

  const rows = await gymsForPhone(phone);
  const generic = new MemberAuthError('Wrong mobile number or PIN.', 401, 'pin');
  if (!rows.length) {
    await wrongPin(phone);
    throw generic;
  }
  const pinHashes = await adminDB.memberDirectory.findMany({ where: { phone, gymId: { in: rows.map((r) => r.gymId) } }, select: { gymId: true, pinHash: true } });
  const hashOf = new Map(pinHashes.map((x) => [x.gymId, x.pinHash]));
  const matched: DirectoryEntry[] = [];
  for (const r of rows) {
    if (!r.appAccess) continue;
    const h = hashOf.get(r.gymId);
    if (h ? await bcrypt.compare(pin, h) : await migrateOldPin(r, pin)) matched.push(r);
  }
  if (!matched.length) {
    await wrongPin(phone);
    if (rows.every((r) => !hashOf.get(r.gymId))) {
      throw new MemberAuthError('Your app isn’t set up yet. Ask your gym to send you the app link on WhatsApp.', 403, 'phone', 'NOT_SET_UP');
    }
    throw generic;
  }
  await clearGuard(phone);

  const chosen = typeof gymId === 'string' && gymId ? matched.find((m) => m.gymId === gymId) : matched.length === 1 ? matched[0] : null;
  if (!chosen) {
    if (typeof gymId === 'string' && gymId) throw new MemberAuthError('You don’t have the app for that gym.', 403);
    const gyms: MemberGymChoice[] = matched.map((m) => ({ gymId: m.gymId, name: m.gym.name, place: place(m.gym) }));
    return { requiresGymSelection: true, gyms };
  }
  return { requiresGymSelection: false, session: await sessionFor(chosen.gymId, chosen.memberId) };
}

/* ── invite links ── */

/** Gym side: a fresh one-time link for this member (older unused links stop working). */
export async function createInvite(gymId: string, schemaName: string, memberId: string) {
  const m = await getDBConnection(schemaName).member.findUnique({ where: { id: memberId }, select: { id: true, phone: true, firstName: true, status: true } });
  if (!m) throw new MemberAuthError('Member not found.', 404);
  const phone = normalizePhone(m.phone);
  if (!phone) throw new MemberAuthError('This member’s mobile number isn’t valid. Fix it first.', 400);
  await linkMember(gymId, m.id, phone);
  await adminDB.memberInvite.deleteMany({ where: { gymId, memberId, usedAt: null } });
  const token = crypto.randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000);
  await adminDB.memberInvite.create({ data: { tokenHash: sha(token), gymId, memberId, phone, expiresAt } });
  await adminDB.memberDirectory.updateMany({ where: { gymId, memberId }, data: { invitedAt: new Date(), appAccess: true } });
  return { token, expiresAt: expiresAt.toISOString(), phone, firstName: m.firstName };
}

async function openInvite(token: unknown) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 80) throw new MemberAuthError('This link isn’t valid.', 404, null, 'INVITE_INVALID');
  const inv = await adminDB.memberInvite.findUnique({ where: { tokenHash: sha(token) } });
  if (!inv) throw new MemberAuthError('This link isn’t valid. Ask your gym to send a new one.', 404, null, 'INVITE_INVALID');
  if (inv.usedAt) throw new MemberAuthError('This link was already used. Sign in with your mobile number and PIN.', 410, null, 'INVITE_USED');
  if (inv.expiresAt < new Date()) throw new MemberAuthError('This link has expired. Ask your gym to send a new one.', 410, null, 'INVITE_EXPIRED');
  const gym = await adminDB.gym.findUnique({ where: { id: inv.gymId }, select: { id: true, name: true, schemaName: true, status: true } });
  if (!gym || gym.status === 'SUSPENDED' || gym.status === 'INACTIVE') throw new MemberAuthError('This gym isn’t available right now.', 403);
  const m = await getDBConnection(gym.schemaName).member.findUnique({ where: { id: inv.memberId }, select: { id: true, firstName: true } });
  if (!m) throw new MemberAuthError('This link isn’t valid any more.', 404, null, 'INVITE_INVALID');
  const here = await adminDB.memberDirectory.findUnique({ where: { gymId_memberId: { gymId: gym.id, memberId: m.id } }, select: { pinHash: true } });
  const elsewhere = await adminDB.memberDirectory.findMany({ where: { phone: inv.phone, gymId: { not: gym.id }, pinHash: { not: null }, appAccess: true }, select: { pinHash: true } });
  const mode: MemberInviteInfo['mode'] = here?.pinHash ? 'reset' : elsewhere.length ? 'existing' : 'new';
  return { inv, gym, m, mode, elsewhere: elsewhere.map((e) => e.pinHash!).filter(Boolean) };
}

export async function inviteInfo(token: unknown): Promise<MemberInviteInfo> {
  const { gym, m, mode } = await openInvite(token);
  return { firstName: m.firstName, gymName: gym.name, mode };
}

/**
 * Finish the link:
 *  - new / reset: { pin, confirmPin }
 *  - existing: { pin } = their current Gyment PIN (copied to this gym), or { pin, confirmPin, newPin: true } for a separate PIN
 */
export async function acceptInvite(token: unknown, body: { pin?: unknown; confirmPin?: unknown; newPin?: unknown }): Promise<MemberSession> {
  const { inv, gym, m, mode, elsewhere } = await openInvite(token);
  let hash: string;
  if (mode === 'existing' && body.newPin !== true) {
    const pin = typeof body.pin === 'string' ? body.pin : '';
    await assertNotLocked(inv.phone);
    let ok: string | null = null;
    for (const h of elsewhere) if (PIN_RE.test(pin) && (await bcrypt.compare(pin, h))) { ok = h; break; }
    if (!ok) {
      await wrongPin(inv.phone);
      throw new MemberAuthError('That isn’t your Gyment PIN. Try again, or create a new PIN for this gym.', 401, 'pin');
    }
    await clearGuard(inv.phone);
    hash = ok;
  } else {
    hash = await bcrypt.hash(checkNewPin(body.pin, body.confirmPin), 10);
  }
  // single use: mark first so a double tap can't set two PINs
  const used = await adminDB.memberInvite.updateMany({ where: { id: inv.id, usedAt: null }, data: { usedAt: new Date() } });
  if (!used.count) throw new MemberAuthError('This link was already used. Sign in with your mobile number and PIN.', 410, null, 'INVITE_USED');
  await linkMember(gym.id, m.id, inv.phone);
  await adminDB.memberDirectory.updateMany({ where: { gymId: gym.id, memberId: m.id }, data: { pinHash: hash, appAccess: true, joinedAt: new Date() } });
  await clearGuard(inv.phone);
  return sessionFor(gym.id, m.id);
}

/* ── signed-in member ── */

export async function changePin(gymId: string, memberId: string, body: { currentPin?: unknown; pin?: unknown; confirmPin?: unknown; allGyms?: unknown }) {
  const row = await adminDB.memberDirectory.findUnique({ where: { gymId_memberId: { gymId, memberId } }, select: { phone: true, pinHash: true } });
  if (!row?.pinHash) throw new MemberAuthError('Your app isn’t set up for this gym.', 400);
  await assertNotLocked(row.phone);
  const current = typeof body.currentPin === 'string' ? body.currentPin : '';
  if (!(await bcrypt.compare(current, row.pinHash))) {
    await wrongPin(row.phone);
    throw new MemberAuthError('Your current PIN is wrong.', 401, 'currentPin');
  }
  const hash = await bcrypt.hash(checkNewPin(body.pin, body.confirmPin), 10);
  // every gym that used the same (current) PIN moves to the new one, so they keep one PIN
  const same = await adminDB.memberDirectory.findMany({ where: { phone: row.phone, pinHash: { not: null } }, select: { id: true, pinHash: true } });
  const ids: string[] = [];
  for (const s of same) if (s.pinHash === row.pinHash || (await bcrypt.compare(current, s.pinHash!))) ids.push(s.id);
  await adminDB.memberDirectory.updateMany({ where: { id: { in: ids } }, data: { pinHash: hash } });
  await clearGuard(row.phone);
  return { gyms: ids.length };
}

/** Other gyms on this mobile the member has set up (for "Switch gym"). */
export async function myGymsFor(gymId: string, memberId: string) {
  const row = await adminDB.memberDirectory.findUnique({ where: { gymId_memberId: { gymId, memberId } }, select: { phone: true } });
  if (!row) return [];
  const all = await adminDB.memberDirectory.findMany({
    where: { phone: row.phone, pinHash: { not: null }, appAccess: true, gym: { status: { in: ['ACTIVE', 'TRIAL'] } } },
    select: { gymId: true, memberId: true, gym: { select: { name: true, city: true, location: true } } },
    orderBy: { createdAt: 'asc' },
  });
  return all.map((a) => ({ gymId: a.gymId, memberId: a.memberId, name: a.gym.name, place: a.gym.city || a.gym.location || '', current: a.gymId === gymId }));
}

export async function switchMemberGym(gymId: string, memberId: string, toGymId: string) {
  const mine = await myGymsFor(gymId, memberId);
  const target = mine.find((g) => g.gymId === toGymId);
  if (!target) throw new MemberAuthError('You don’t have the app for that gym.', 403);
  return sessionFor(target.gymId, target.memberId);
}

/** Refresh: re-checks the gym, plan and app access every time. */
export async function refreshMember(details: { id: string; domain: string; demo?: boolean }) {
  const row = await adminDB.memberDirectory.findUnique({ where: { gymId_memberId: { gymId: details.domain, memberId: details.id } }, select: { appAccess: true, pinHash: true } });
  // a demo member has no PIN: the demo opens the app directly
  if (!row?.appAccess || (!row.pinHash && details.demo !== true)) throw new MemberAuthError('Please sign in again.', 401);
  return sessionFor(details.domain, details.id, details.demo === true);
}
