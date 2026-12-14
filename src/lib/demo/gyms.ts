/**
 * Demo gyms: each partner gets their own, with sample data and four ready logins
 * (owner, front desk, trainer, member). Changes made during a demo are real but stay inside
 * that partner's demo gym; "Reset demo" (and the nightly job) puts the sample data back.
 */
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import config from '@/lib/config';
import { adminDB, createAndMigrateNewSchema, getDBConnection } from '@/lib/db/prisma';
import { hashPassword, generateLoginToken } from '@helpers/index';
import { normalizePlanFeatures } from '@/constants/planFeatures';
import { clearEntitlementsCache } from '@/lib/auth/entitlements';
import { gymCodeFrom, schemaNameFor } from '@/lib/gyms/validate';
import { DEMO_MEMBER_PHONE, seedDemoGym, wipeTenant } from './seed';
import { clearDemoGymIds } from './ids';
import type { DemoRole, DemoGymRow, DemoSession } from '@/types/demo';

const DAY = 86_400_000;
const DEMO_EMAIL_DOMAIN = '@demo.gyment.app';
export const DEMO_DEFAULT_NAME = 'Gyment Demo Gym';

export class DemoError extends Error {
  constructor(message: string, public status = 400, public code?: string) {
    super(message);
  }
}

interface DemoMeta {
  source: 'demo';
  demo: true;
  dealerId: string | null;
  createdAt: string;
  resetAt?: string;
}
const metaOf = (m: unknown) => (m && typeof m === 'object' && (m as DemoMeta).demo === true ? (m as DemoMeta) : null);

/* ───────── find / create ───────── */

/** The partner's own demo gym, if made already. */
export async function findDemoGym(dealerId: string) {
  const g = await adminDB.gym.findFirst({ where: { meta: { path: ['dealerId'], equals: dealerId } }, select: { id: true, name: true, schemaName: true, status: true, meta: true } });
  return g && metaOf(g.meta) ? g : null;
}

async function loadDemoGym(gymId: string) {
  const g = await adminDB.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true, code: true, schemaName: true, status: true, ownerName: true, meta: true } });
  const meta = g ? metaOf(g.meta) : null;
  if (!g || !meta) throw new DemoError('This demo gym no longer exists. Open the demo again from the partner app.', 404, 'NO_DEMO');
  return { ...g, meta };
}

/** Creates a demo gym (≈10–20 s: new schema + sample data). */
export async function createDemoGym(opts: { dealerId: string | null; gymName?: string; ownerName?: string; actor?: string | null }) {
  // the plan with the most features, so the demo shows everything
  const plans = await adminDB.plan.findMany({ where: { isActive: true }, select: { id: true, name: true, features: true } });
  if (!plans.length) throw new DemoError('No Gyment plans yet. Ask the Gyment team to add one.', 409, 'NO_PLAN');
  const plan = plans
    .map((p) => ({ p, n: Object.values(normalizePlanFeatures(p.features).enabledFeatures).filter(Boolean).length }))
    .sort((a, b) => b.n - a.n)[0].p;

  const name = cleanName(opts.gymName) || DEMO_DEFAULT_NAME;
  const owner = cleanName(opts.ownerName) || 'Owner';
  let code = '';
  let schemaName = '';
  for (let i = 0; i < 6; i++) {
    code = gymCodeFrom(crypto.randomBytes(6));
    schemaName = schemaNameFor('Demo Gym', new Date(), crypto.randomInt(0, 10000));
    const taken = await adminDB.gym.findFirst({ where: { OR: [{ code }, { schemaName }] }, select: { id: true } });
    if (!taken) break;
  }
  const tag = code.toLowerCase();
  const start = new Date();
  // nobody ever signs in with these passwords — the demo opens each login directly
  const pw = async () => hashPassword(crypto.randomBytes(24).toString('base64url'));

  const created = await adminDB.$transaction(async (tx) => {
    const meta: DemoMeta = { source: 'demo', demo: true, dealerId: opts.dealerId, createdAt: start.toISOString() };
    const gym = await tx.gym.create({
      data: { code, schemaName, name, location: 'Anna Nagar', city: 'Chennai', state: 'Tamil Nadu', ownerName: owner, contactPhone: '9000000001', status: 'ACTIVE', meta: meta as object },
    });
    const users = await Promise.all([
      tx.user.create({ data: { name: owner, email: `owner-${tag}${DEMO_EMAIL_DOMAIN}`, phone: null, passwordHash: await pw(), status: 'ACTIVE' } }),
      tx.user.create({ data: { name: 'Kavitha (Front desk)', email: `desk-${tag}${DEMO_EMAIL_DOMAIN}`, phone: null, passwordHash: await pw(), status: 'ACTIVE' } }),
      tx.user.create({ data: { name: 'Vikram Raj', email: `trainer-${tag}${DEMO_EMAIL_DOMAIN}`, phone: null, passwordHash: await pw(), status: 'ACTIVE' } }),
    ]);
    await tx.gymUser.createMany({
      data: [
        { gymId: gym.id, userId: users[0].id, role: 'GYM_ADMIN', status: 'ACTIVE', isPrimary: true },
        { gymId: gym.id, userId: users[1].id, role: 'RECEPTIONIST', status: 'ACTIVE', designation: 'Front desk' },
        { gymId: gym.id, userId: users[2].id, role: 'TRAINER', status: 'ACTIVE', designation: 'Head trainer' },
      ],
    });
    await tx.gymSubscription.create({
      data: { gymId: gym.id, planId: plan.id, billingCycle: 'MONTHLY', status: 'ACTIVE', startDate: start, renewalDate: new Date(start.getTime() + 3650 * DAY), price: 0, notes: 'Demo gym (not a customer)', paymentStatus: 'WAIVED', amountPaid: 0, dueDate: start, waivedReason: 'Demo gym', waivedAt: start },
    });
    return { gym, userIds: users.map((u) => u.id) };
  });

  try {
    await createAndMigrateNewSchema(schemaName);
    await populate(created.gym.id, schemaName);
  } catch (e) {
    await dropDemoGym(created.gym.id, schemaName, created.userIds);
    console.error('Demo gym failed:', e);
    throw new DemoError('Could not set up the demo gym. Nothing was saved — please try again.', 500);
  }
  await adminDB.auditLog
    .create({ data: { type: 'CREATE', action: 'Demo gym created', details: `${plan.name} plan · sample data${opts.dealerId ? ' · partner demo' : ''}`, entityType: 'Gym', entityId: created.gym.id, gymId: created.gym.id, actorAdminId: opts.actor ?? null } })
    .catch(() => undefined);
  clearEntitlementsCache();
  clearDemoGymIds();
  return created.gym;
}

/** Sample data + the logins' links into it (trainer profile, member app access). */
async function populate(gymId: string, schemaName: string) {
  const db = getDBConnection(schemaName);
  const trainerUser = await adminDB.gymUser.findFirst({ where: { gymId, role: 'TRAINER' }, select: { userId: true } });
  const seeded = await seedDemoGym(db, { trainerUserId: trainerUser?.userId ?? null });
  // member app: the first 14 members have the app (shows "app users" on the dashboard)
  await adminDB.memberDirectory.deleteMany({ where: { gymId } });
  await adminDB.memberDirectory.createMany({
    data: seeded.memberIds.slice(0, 14).map((memberId, i) => ({
      gymId, memberId, phone: seeded.memberPhones[i], appAccess: true,
      invitedAt: new Date(Date.now() - (40 - i) * DAY), joinedAt: i < 10 ? new Date(Date.now() - (38 - i) * DAY) : null, lastSeenAt: i < 8 ? new Date(Date.now() - i * 3600_000) : null,
    })),
  });
}

/* ───────── change ───────── */

const cleanName = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '');

/** Show the demo under the client's gym name (and owner name, for the greeting). */
export async function renameDemoGym(gymId: string, opts: { gymName?: unknown; ownerName?: unknown }) {
  const g = await loadDemoGym(gymId);
  const name = cleanName(opts.gymName);
  const owner = cleanName(opts.ownerName);
  if (name && name.length < 2) throw new DemoError('Enter the gym’s name.', 400, 'gymName');
  if (name && name !== g.name) await adminDB.gym.update({ where: { id: gymId }, data: { name } });
  if (owner && owner !== g.ownerName) {
    await adminDB.gym.update({ where: { id: gymId }, data: { ownerName: owner } });
    const o = await adminDB.gymUser.findFirst({ where: { gymId, role: 'GYM_ADMIN', isPrimary: true }, select: { userId: true } });
    if (o) await adminDB.user.update({ where: { id: o.userId }, data: { name: owner } });
  }
}

/** Puts the sample data back (removes anything added during demos). */
export async function resetDemoGym(gymId: string) {
  const g = await loadDemoGym(gymId);
  const db = getDBConnection(g.schemaName);
  await wipeTenant(db, g.schemaName);
  await populate(g.id, g.schemaName);
  await adminDB.gym.update({ where: { id: g.id }, data: { meta: { ...g.meta, resetAt: new Date().toISOString() } as object } });
}

/** Nightly: every demo gym starts the day fresh (dates move with the calendar). */
export async function resetAllDemoGyms() {
  const gyms = await adminDB.gym.findMany({ where: { meta: { path: ['demo'], equals: true } }, select: { id: true } });
  let ok = 0;
  for (const g of gyms) {
    try {
      await resetDemoGym(g.id);
      ok++;
    } catch (e) {
      console.error('Demo reset failed', g.id, e);
    }
  }
  return { total: gyms.length, reset: ok };
}

async function dropDemoGym(gymId: string, schemaName: string, userIds: string[]) {
  if (/^[a-z0-9_]+$/i.test(schemaName)) await adminDB.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE;`).catch(() => undefined);
  await adminDB.gym.delete({ where: { id: gymId } }).catch(() => undefined);
  // only demo logins, never a real account
  await adminDB.user.deleteMany({ where: { id: { in: userIds }, email: { endsWith: DEMO_EMAIL_DOMAIN } } }).catch(() => undefined);
}

export async function deleteDemoGym(gymId: string, actor: string | null) {
  const g = await loadDemoGym(gymId);
  const links = await adminDB.gymUser.findMany({ where: { gymId }, select: { userId: true } });
  await dropDemoGym(g.id, g.schemaName, links.map((l) => l.userId));
  clearDemoGymIds();
  await adminDB.auditLog.create({ data: { type: 'DELETE', action: 'Demo gym deleted', details: g.name, entityType: 'Gym', entityId: g.id, actorAdminId: actor } }).catch(() => undefined);
}

export async function listDemoGyms(): Promise<DemoGymRow[]> {
  const gyms = await adminDB.gym.findMany({ where: { meta: { path: ['demo'], equals: true } }, orderBy: { createdAt: 'desc' }, select: { id: true, name: true, createdAt: true, meta: true, schemaName: true } });
  const dealerIds = gyms.map((g) => metaOf(g.meta)?.dealerId).filter((x): x is string => !!x);
  const [dealers, shown, signups] = dealerIds.length
    ? await Promise.all([
        adminDB.dealer.findMany({ where: { id: { in: dealerIds } }, select: { id: true, name: true, code: true } }),
        // a lead is saved (or marked) every time a partner opens the demo for a gym
        adminDB.dealerLead.groupBy({ by: ['dealerId'], where: { dealerId: { in: dealerIds }, note: { contains: DEMO_SEEN } }, _count: { _all: true } }),
        adminDB.dealerGym.groupBy({ by: ['dealerId'], where: { dealerId: { in: dealerIds } }, _count: { _all: true } }),
      ])
    : [[], [], []];
  return gyms.map((g) => {
    const m = metaOf(g.meta)!;
    const d = dealers.find((x) => x.id === m.dealerId);
    const demos = shown.find((x) => x.dealerId === m.dealerId)?._count._all ?? 0;
    const joined = signups.find((x) => x.dealerId === m.dealerId)?._count._all ?? 0;
    return { id: g.id, name: g.name, createdAt: g.createdAt.toISOString(), resetAt: m.resetAt ?? null, partner: d ? { id: d.id, name: d.name, code: d.code } : null, demosShown: demos, signups: joined };
  });
}

/** Written in a partner's lead note when they open the demo for that gym. */
export const DEMO_SEEN = 'Saw the demo';

/* ───────── sessions ───────── */

const PASS_TTL = '12h';
const VIEW_TTL = '24h';
export type DemoScope = 'full' | 'view';

/**
 * A demo pass opens one demo gym. "full" (the partner): switch logins, reset, share.
 * "view" (a link the partner sends the owner): switch logins only, for 24 hours.
 */
export function signDemoPass(gymId: string, dealerId: string | null, scope: DemoScope = 'full') {
  return jwt.sign({ typ: 'demo_pass', gymId, dealerId, scope }, config.adminkeys.private_key, { algorithm: 'RS256', expiresIn: scope === 'view' ? VIEW_TTL : PASS_TTL });
}

export function verifyDemoPass(pass: unknown): { gymId: string; dealerId: string | null; scope: DemoScope } {
  if (typeof pass !== 'string' || pass.length > 4000) throw new DemoError('This demo has ended. Open it again from the partner app.', 401, 'DEMO_EXPIRED');
  try {
    const d = jwt.verify(pass, config.adminkeys.public_key, { algorithms: ['RS256'] }) as { typ?: string; gymId?: string; dealerId?: string | null; scope?: string };
    if (d.typ !== 'demo_pass' || !d.gymId) throw new Error('bad');
    return { gymId: d.gymId, dealerId: d.dealerId ?? null, scope: d.scope === 'view' ? 'view' : 'full' };
  } catch {
    throw new DemoError('This demo has ended. Open it again from the partner app.', 401, 'DEMO_EXPIRED');
  }
}

/** Signs in as one of the demo gym's logins. */
export async function demoRoleSession(gymId: string, role: DemoRole): Promise<DemoSession> {
  const g = await loadDemoGym(gymId);
  if (g.status !== 'ACTIVE') throw new DemoError('This demo gym is switched off.', 403);

  if (role === 'MEMBER') {
    const m = await getDBConnection(g.schemaName).member.findUnique({ where: { phone: DEMO_MEMBER_PHONE }, select: { id: true, firstName: true, lastName: true, email: true, memberCode: true } });
    if (!m) throw new DemoError('The sample member is missing. Tap “Reset demo” to fix it.', 409);
    const name = `${m.firstName} ${m.lastName}`.trim();
    const t = generateLoginToken({ id: m.id, email: m.email || `${m.memberCode}@member.gyment`, name, domain: g.id, role: 'MEMBER', demo: true });
    return { kind: 'member', session: { token: t.token, refreshToken: t.refreshtoken, member: { id: m.id, firstName: m.firstName, name, gymId: g.id, gymName: g.name } } };
  }

  const gymRole = role === 'FRONT_DESK' ? 'RECEPTIONIST' : role;
  const link = await adminDB.gymUser.findFirst({
    where: { gymId, role: gymRole, status: 'ACTIVE', user: { status: 'ACTIVE', email: { endsWith: DEMO_EMAIL_DOMAIN } } },
    orderBy: { isPrimary: 'desc' },
    select: { role: true, user: { select: { id: true, email: true, name: true, phone: true } } },
  });
  if (!link) throw new DemoError('This demo login is missing. Ask the Gyment team to recreate the demo gym.', 409);
  // a demo login must never open any other gym
  const elsewhere = await adminDB.gymUser.count({ where: { userId: link.user.id, gymId: { not: gymId } } });
  if (elsewhere) throw new DemoError('This demo isn’t set up correctly. Please ask the Gyment team.', 409);
  const t = generateLoginToken({ id: link.user.id, email: link.user.email, name: link.user.name, domain: g.id, role: role === 'FRONT_DESK' ? 'FRONT_DESK' : role, demo: true });
  return {
    kind: 'staff',
    token: t.token,
    refreshtoken: t.refreshtoken,
    user: { id: link.user.id, email: link.user.email, name: link.user.name, phone: link.user.phone, role: link.role, gymId: g.id, gymName: g.name, gymCode: g.code, status: 'ACTIVE', demo: true },
  };
}

/** Who the four demo logins are (for the switch page), and the details "Start free trial" carries. */
export async function demoInfo(gymId: string, scope: DemoScope) {
  const g = await loadDemoGym(gymId);
  const dealer = g.meta.dealerId ? await adminDB.dealer.findUnique({ where: { id: g.meta.dealerId }, select: { code: true, status: true } }) : null;
  const lead = g.meta.dealerId ? await adminDB.dealerLead.findFirst({ where: { dealerId: g.meta.dealerId, gymName: { equals: g.name, mode: 'insensitive' } }, orderBy: { updatedAt: 'desc' }, select: { ownerName: true, phone: true } }) : null;
  const links = await adminDB.gymUser.findMany({ where: { gymId }, select: { role: true, user: { select: { name: true } } } });
  const nameOf = (r: string) => links.find((l) => l.role === r)?.user.name ?? '';
  const m = await getDBConnection(g.schemaName).member.findUnique({ where: { phone: DEMO_MEMBER_PHONE }, select: { firstName: true, lastName: true } });
  return {
    gymName: g.name,
    scope,
    resetAt: g.meta.resetAt ?? null,
    trial: { ref: dealer?.status === 'ACTIVE' ? dealer.code : null, ownerName: lead?.ownerName ?? null, phone: lead?.phone ?? null },
    people: { GYM_ADMIN: nameOf('GYM_ADMIN'), FRONT_DESK: nameOf('RECEPTIONIST'), TRAINER: nameOf('TRAINER'), MEMBER: m ? `${m.firstName} ${m.lastName}`.trim() : '' },
  };
}
