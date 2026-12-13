/**
 * Self signup: a gym owner creates their own account + gym on a free trial.
 * Same provisioning as "Add gym" in super admin (own schema, GYM_ADMIN login, TRIAL subscription),
 * An owner who already has a Gyment login (another gym / branch) adds the new gym to that same login —
 * only after proving it's them with their current password. At login they then pick which gym to open.
 */
import { cleanCode, CODE_RE } from '@/lib/dealer/rules';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import LoggerInstance from '@loaders/logger';
import { adminDB, createAndMigrateNewSchema } from '@loaders/prisma';
import { GymStatus, BillingCycle, GymRole, GymSubscriptionStatus } from '@adminDB/index';
import { clearEntitlementsCache } from '@helpers/entitlements';
import { hashPassword, generateLoginToken } from '@helpers/index';
import { newPeriodBilling } from '@/lib/billing/service';
import { gymCodeFrom, normalizePhone, periodEnd, phoneVariants, schemaNameFor } from '@/lib/gyms/validate';
import { passwordProblem } from '@/lib/auth/password';
import { getSignupConfig, trialPlan } from './config';
import { addHit, hitsIn } from '@/lib/http/rateLimit';
import { isTrialPeriod } from '@/lib/billing/trial';
import type { SignupRequest } from '@/types/signup';

export class SignupError extends Error {
  constructor(message: string, public field: string | null = null, public http = 400) {
    super(message);
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

/* ── Free spam guard (per network, per hour) ── */
const WINDOW = 60 * 60 * 1000;
/** 3 new gyms, 10 wrong passwords, 10 email checks per hour */
const LIMITS = { create: 3, badpw: 10, check: 10 } as const;
const overLimit = (kind: keyof typeof LIMITS, ip: string) => hitsIn(`signup:${kind}:${ip}`, WINDOW) >= LIMITS[kind];
const hit = (kind: keyof typeof LIMITS, ip: string) => addHit(`signup:${kind}:${ip}`);

/**
 * One free trial at a time per login: if any gym this person owns is still on a trial
 * (running, or ended without paying), a new trial gym isn't allowed until that one is paid.
 */
async function trialGymOf(userId: string) {
  const owned = await adminDB.gymUser.findMany({
    where: { userId, role: GymRole.GYM_ADMIN },
    select: {
      gym: {
        select: {
          name: true,
          status: true,
          subscriptions: { where: { status: { not: GymSubscriptionStatus.CANCELLED } }, orderBy: { startDate: 'desc' }, take: 1, select: { status: true, waivedReason: true } },
        },
      },
    },
  });
  const hit = owned.find(({ gym }) => {
    const last = gym.subscriptions[0];
    if (gym.status === GymStatus.TRIAL) return true;
    if (!last) return false;
    // latest period is a trial (running, in grace, or lapsed). A free/waived *paid* plan is not a trial.
    return isTrialPeriod(last);
  });
  return hit?.gym.name ?? null;
}
const trialBlockedMessage = (gym: string) =>
  `${gym} is still on a free trial. You can add another gym once ${gym} is on a paid plan — or ask us to add it for you.`;

/** Step 1: is this email already a Gyment login? (so the form asks for the existing password instead) */
export async function checkSignupEmail(rawEmail: unknown, ip: string) {
  if (overLimit('check', ip)) throw new SignupError('Too many tries. Please wait a while and try again.', null, 429);
  hit('check', ip);
  const email = text(rawEmail, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new SignupError('Enter a valid email address.', 'email');
  const u = await adminDB.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true, name: true, status: true } });
  if (u && u.status !== 'ACTIVE') throw new SignupError('This account is not active. Please contact us.', 'email', 403);
  if (u) {
    const onTrial = await trialGymOf(u.id);
    if (onTrial) throw new SignupError(trialBlockedMessage(onTrial), 'email', 409);
  }
  return { exists: Boolean(u), name: u ? u.name.split(' ')[0] : null };
}

export function cleanSignup(body: Partial<SignupRequest>, existing: boolean) {
  const email = text(body.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new SignupError('Enter a valid email address.', 'email');
  const password = typeof body.password === 'string' ? body.password : '';
  let name = '';
  let phone = '';
  if (existing) {
    if (!password) throw new SignupError('Enter your password.', 'password');
  } else {
    name = text(body.name, 100);
    if (name.length < 2) throw new SignupError('Enter your name.', 'name');
    phone = normalizePhone(body.phone) ?? '';
    if (!phone) throw new SignupError('Enter a valid 10-digit mobile number.', 'phone');
    const pwErr = passwordProblem(password);
    if (pwErr) throw new SignupError(pwErr, 'password');
    if (body.confirmPassword !== undefined && body.confirmPassword !== password) throw new SignupError('Passwords don’t match.', 'confirmPassword');
  }
  // letters (any language), numbers, spaces and simple punctuation only — no emoji / symbols
  const gymName = text(body.gymName, 120).replace(/[^\p{L}\p{N}\p{M} &'.,()\-/]/gu, '').replace(/\s+/g, ' ').trim();
  if (gymName.length < 2) throw new SignupError('Enter your gym’s name.', 'gymName');
  const city = text(body.city, 80).replace(/[^\p{L}\p{M} .\-]/gu, '').replace(/\s+/g, ' ').trim();
  if (city.length < 2) throw new SignupError('Enter your city.', 'city');
  const location = text(body.location, 120) || city;
  return { name, phone, email, password, gymName, city, location };
}

export async function selfSignup(body: Partial<SignupRequest>, ip: string) {
  const cfg = await getSignupConfig();
  if (!cfg.enabled) throw new SignupError('New sign-ups are paused right now. Please contact us.', null, 403);
  // honeypot: pretend it worked, do nothing
  if (typeof body.website === 'string' && body.website.trim()) throw new SignupError('Could not create the account.', null, 400);

  const rawEmail = text(body.email, 160).toLowerCase();
  const byEmail = rawEmail
    ? await adminDB.user.findFirst({ where: { email: { equals: rawEmail, mode: 'insensitive' } }, select: { id: true, name: true, email: true, phone: true, status: true, passwordHash: true } })
    : null;
  const input = cleanSignup(body, Boolean(byEmail));
  if (overLimit('create', ip)) throw new SignupError('Too many sign-ups from this network. Please try again in an hour.', null, 429);

  if (byEmail) {
    // adding another gym/branch to an existing login: prove it's them
    if (overLimit('badpw', ip)) throw new SignupError('Too many wrong passwords. Please try again in an hour.', 'password', 429);
    if (byEmail.status !== 'ACTIVE') throw new SignupError('This account is not active. Please contact us.', 'email', 403);
    if (!byEmail.passwordHash || !(await bcrypt.compare(input.password, byEmail.passwordHash))) {
      hit('badpw', ip);
      throw new SignupError('That password is wrong. Use the password you log in to Gyment with.', 'password', 401);
    }
    const onTrial = await trialGymOf(byEmail.id);
    if (onTrial) throw new SignupError(trialBlockedMessage(onTrial), 'email', 409);
    input.name = byEmail.name;
    input.phone = byEmail.phone ?? '';
  } else {
    const byPhone = await adminDB.user.findFirst({ where: { phone: { in: phoneVariants(input.phone) } }, select: { id: true } });
    if (byPhone) throw new SignupError('This mobile number already has a Gyment login. Use that login’s email above to add this gym to it.', 'phone', 409);
  }
  hit('create', ip);
  const linking = Boolean(byEmail);

  const plan = await trialPlan(cfg.trialPlanId);
  if (!plan) throw new SignupError('Sign-ups aren’t ready yet. Please contact us.', null, 503);

  const gymId = crypto.randomUUID();
  let gymCode = '';
  let schemaName = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    gymCode = gymCodeFrom(crypto.randomBytes(6));
    schemaName = schemaNameFor(input.gymName, new Date(), crypto.randomInt(0, 10000));
    const taken = await adminDB.gym.findFirst({ where: { OR: [{ code: gymCode }, { schemaName }] }, select: { id: true } });
    const exists: { n: number }[] = await adminDB.$queryRawUnsafe(`SELECT 1 AS n FROM information_schema.schemata WHERE schema_name = $1`, schemaName);
    if (!taken && exists.length === 0) break;
    if (attempt === 5) throw new SignupError('Could not create the gym. Please try again.', null, 409);
  }

  const passwordHash = linking ? null : await hashPassword(input.password);
  const refCode = cleanCode(body.ref);
  const refDealer = refCode && CODE_RE.test(refCode)
    ? await adminDB.dealer.findFirst({ where: { code: refCode, status: 'ACTIVE' }, select: { id: true, phone: true, email: true } })
    : null;
  // a partner can't refer their own gym (same mobile or email as the owner)
  const ownerPhone = normalizePhone(linking ? byEmail?.phone : input.phone);
  const selfReferral = !!refDealer && ((!!ownerPhone && ownerPhone === refDealer.phone) || (!!refDealer.email && refDealer.email === input.email));
  const dealerId = refDealer && !selfReferral ? refDealer.id : null;
  const startDate = new Date();
  const renewalDate = periodEnd(startDate, 'TRIAL', BillingCycle.MONTHLY, cfg.trialDays);

  const created = await adminDB
    .$transaction(async (tx) => {
    const gym = await tx.gym.create({
      data: {
        id: gymId,
        code: gymCode,
        schemaName,
        name: input.gymName,
        location: input.location,
        city: input.city,
        contactEmail: input.email,
        contactPhone: input.phone || null,
        ownerName: input.name,
        ownerPhone: input.phone || null,
        status: GymStatus.TRIAL,
        meta: { source: 'self_signup', signupAt: startDate.toISOString() },
      },
    });
    const user = linking
      ? { id: byEmail!.id }
      : await tx.user.create({ data: { name: input.name, email: input.email, phone: input.phone, passwordHash: passwordHash!, status: 'ACTIVE' } });
    await tx.gymUser.create({ data: { gymId: gym.id, userId: user.id, role: GymRole.GYM_ADMIN, status: 'ACTIVE', isPrimary: !linking } });
    await tx.gymSubscription.create({
      data: {
        gymId: gym.id,
        planId: plan.id,
        billingCycle: BillingCycle.MONTHLY,
        status: GymSubscriptionStatus.TRIAL,
        startDate,
        renewalDate,
        price: 0,
        notes: `${cfg.trialDays}-day free trial (self signup)`,
        ...(await newPeriodBilling(tx, { price: 0, startDate, trial: true })),
      },
    });
    // brought by a partner: lock this gym to them (only if the code is an active partner)
    if (dealerId) await tx.dealerGym.create({ data: { gymId: gym.id, dealerId } });
    return { gym, user };
  })
    .catch((e: { code?: string; meta?: { target?: string[] | string } }) => {
      // two sign-ups racing with the same email / mobile: the database refuses the second one
      if (e?.code === 'P2002') {
        const t = String(e.meta?.target ?? '');
        if (t.includes('email')) throw new SignupError('An account with this email was just created. Log in instead.', 'email', 409);
        if (t.includes('phone')) throw new SignupError('This mobile number is already used by another account. Log in with that account’s email to add a gym.', 'phone', 409);
        throw new SignupError('Please try again in a moment.', null, 409);
      }
      throw e;
    });

  try {
    await createAndMigrateNewSchema(schemaName);
  } catch (e: unknown) {
    LoggerInstance.error(`Self signup: provisioning '${schemaName}' failed, rolling back: %o`, (e as Error)?.message || e);
    await adminDB.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE;`).catch(() => undefined);
    await adminDB.gym.delete({ where: { id: created.gym.id } }).catch(() => undefined);
    if (!linking) await adminDB.user.delete({ where: { id: created.user.id } }).catch(() => undefined);
    throw new SignupError('Could not set up your gym right now. Nothing was saved — please try again.', null, 500);
  }

  await adminDB.auditLog.create({
    data: {
      type: 'CREATE',
      action: `Self signup: ${input.gymName}`,
      details: `${plan.name} · ${cfg.trialDays}-day trial · ${input.name} (${input.email})${linking ? ' · added to existing login' : ''}`,
      entityType: 'Gym',
      entityId: created.gym.id,
      gymId: created.gym.id,
      metadata: { schema: schemaName, planId: plan.id, source: 'self_signup', dealerCode: dealerId ? refCode : null },
    },
  }).catch(() => undefined);
  clearEntitlementsCache();
  await adminDB.user.update({ where: { id: created.user.id }, data: { lastLogin: new Date() } }).catch(() => undefined);

  const tokens = generateLoginToken({ id: created.user.id, email: input.email, name: input.name, domain: created.gym.id, role: 'GYM_ADMIN' });
  return {
    user: {
      id: created.user.id,
      email: input.email,
      name: input.name,
      phone: input.phone || null,
      role: 'GYM_ADMIN',
      gymId: created.gym.id,
      gymName: created.gym.name,
      gymCode: created.gym.code,
      status: 'ACTIVE',
    },
    token: tokens.token,
    refreshtoken: tokens.refreshtoken,
    trialEndsOn: renewalDate.toISOString(),
    trialDays: cfg.trialDays,
    addedToExistingAccount: linking,
  };
}
