/**
 * Gym-admin settings: gym profile, branding, own account, password, rules and the GYMENT subscription.
 * Profile, branding and rules are stored per gym in GymSetting (tenant DB); identity also syncs to the admin Gym row.
 */
import bcrypt from 'bcryptjs';
import { adminDB, type TenantPrismaClient } from '@/lib/db/prisma';
import { InputError } from '@/lib/gymadmin/http';
import { passwordProblem } from '@/lib/auth/password';
import { normalizePhone, phoneVariants } from '@/lib/gyms/validate';
import { getGymEntitlements } from '@/lib/auth/entitlements';
import { limitNumber, VALID_FEATURE_KEYS, type LimitKey } from '@/constants/planFeatures';
import { ANALYTICS_LEVEL_INFO, FEATURE_LABELS } from '@/data/plans';
import type { AccountData, BrandingData, GymBill, GymProfileData, GymRules, SubscriptionInfo } from '@/types/gymSettings';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UPI = /^[\w.-]{2,}@[a-zA-Z][a-zA-Z0-9.]{1,}$/;

export async function readSetting<T>(db: TenantPrismaClient, key: string, fallback: T): Promise<T> {
  const row = await db.gymSetting.findUnique({ where: { key } });
  if (!row?.value) return fallback;
  try {
    return { ...fallback, ...JSON.parse(row.value) };
  } catch {
    return fallback;
  }
}
export const writeSetting = (db: TenantPrismaClient, key: string, value: unknown) =>
  db.gymSetting.upsert({ where: { key }, update: { value: JSON.stringify(value) }, create: { key, value: JSON.stringify(value) } });

/* ───────── profile ───────── */

/** "6:00 AM – 10:00 PM" (old format) → ["06:00","22:00"] */
function parseOldHours(s: unknown): [string, string] {
  const m = typeof s === 'string' ? s.match(/(\d{1,2}):(\d{2})\s*(AM|PM).*?(\d{1,2}):(\d{2})\s*(AM|PM)/i) : null;
  if (!m) return ['06:00', '22:00'];
  const to24 = (h: string, mm: string, ap: string) => `${String((Number(h) % 12) + (ap.toUpperCase() === 'PM' ? 12 : 0)).padStart(2, '0')}:${mm}`;
  return [to24(m[1], m[2], m[3]), to24(m[4], m[5], m[6])];
}

export async function getProfile(db: TenantPrismaClient, gymId: string): Promise<GymProfileData> {
  const [gym, saved] = await Promise.all([adminDB.gym.findUnique({ where: { id: gymId } }), readSetting<Record<string, unknown>>(db, 'profile_settings', {})]);
  const [o, c] = saved.openTime ? [String(saved.openTime), String(saved.closeTime)] : parseOldHours(saved.workingHours);
  return {
    gymName: gym?.name ?? String(saved.gymName ?? ''),
    ownerName: String(saved.ownerName ?? gym?.ownerName ?? ''),
    phone: String(saved.phone ?? gym?.contactPhone ?? gym?.ownerPhone ?? ''),
    email: String(saved.email ?? gym?.contactEmail ?? ''),
    address: String(saved.address ?? gym?.address ?? ''),
    openTime: o,
    closeTime: c,
    upiId: String(saved.upiId ?? ''),
    paymentNote: String(saved.paymentNote ?? ''),
    weeklyOff: cleanWeeklyOff(saved.weeklyOff),
    holidays: cleanHolidays(saved.holidays),
  };
}

const cleanWeeklyOff = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : []);
function cleanHolidays(v: unknown) {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  return v
    .map((h) => ({ date: str((h as { date?: unknown })?.date, 10), name: str((h as { name?: unknown })?.name, 60) }))
    .filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.date) && h.name && !seen.has(h.date) && seen.add(h.date))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 60);
}

export async function saveProfile(db: TenantPrismaClient, gymId: string, body: Record<string, unknown>): Promise<GymProfileData> {
  const gymName = str(body.gymName, 80);
  if (gymName.length < 2) throw new InputError('Enter the gym’s name.', 400, 'gymName');
  const ownerName = str(body.ownerName, 80);
  if (ownerName.length < 2) throw new InputError('Enter the owner’s name.', 400, 'ownerName');
  const phone = normalizePhone(body.phone);
  if (!phone) throw new InputError('Enter a valid 10-digit mobile number.', 400, 'phone');
  const email = str(body.email, 120).toLowerCase();
  if (email && !EMAIL.test(email)) throw new InputError('Enter a valid email or leave it empty.', 400, 'email');
  const openTime = str(body.openTime, 5);
  const closeTime = str(body.closeTime, 5);
  if (!TIME.test(openTime)) throw new InputError('Pick an opening time.', 400, 'openTime');
  if (!TIME.test(closeTime)) throw new InputError('Pick a closing time.', 400, 'closeTime');
  if (openTime === closeTime) throw new InputError('Opening and closing time can’t be the same.', 400, 'closeTime');
  const upiId = str(body.upiId, 60);
  if (upiId && !UPI.test(upiId)) throw new InputError('Enter a valid UPI ID, like yourgym@okicici.', 400, 'upiId');
  const holidays = cleanHolidays(body.holidays);
  if (Array.isArray(body.holidays) && holidays.length !== body.holidays.length) throw new InputError('Each holiday needs a date and a name, and one holiday per date.', 400, 'holidays');
  const data: GymProfileData = { gymName, ownerName, phone, email, address: str(body.address, 300), openTime, closeTime, upiId, paymentNote: str(body.paymentNote, 120), weeklyOff: cleanWeeklyOff(body.weeklyOff), holidays };
  const prev = await readSetting<Record<string, unknown>>(db, 'profile_settings', {});
  await writeSetting(db, 'profile_settings', { ...prev, ...data, workingHours: undefined });
  await adminDB.gym.update({ where: { id: gymId }, data: { name: gymName, ownerName, contactPhone: phone, contactEmail: email || null, address: data.address || null } });
  return data;
}

/* ───────── branding (Pro) ───────── */

export const getBranding = (db: TenantPrismaClient) => readSetting<BrandingData>(db, 'branding_settings', { logo: null, accent: '#1f8954' });

export async function saveBranding(db: TenantPrismaClient, body: Record<string, unknown>): Promise<BrandingData> {
  const accent = str(body.accent, 7);
  if (!/^#[0-9a-fA-F]{6}$/.test(accent)) throw new InputError('Pick a colour.', 400, 'accent');
  let logo: string | null = null;
  if (body.logo) {
    const s = String(body.logo);
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(s)) throw new InputError('Use a PNG, JPG or WebP image.', 400, 'logo');
    if (s.length > 300_000) throw new InputError('Logo is too large — use an image under 200 KB.', 400, 'logo');
    logo = s;
  }
  const data = { logo, accent };
  await writeSetting(db, 'branding_settings', data);
  return data;
}

/* ───────── own account ───────── */

export async function getAccount(userId: string, role: string): Promise<AccountData> {
  const u = await adminDB.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true } });
  if (!u) throw new InputError('Account not found.', 404);
  return { name: u.name, email: u.email, phone: u.phone ?? '', role };
}

export async function saveAccount(userId: string, body: Record<string, unknown>) {
  const name = str(body.name, 80);
  if (name.length < 2) throw new InputError('Enter your name.', 400, 'name');
  const email = str(body.email, 120).toLowerCase();
  if (!EMAIL.test(email)) throw new InputError('Enter a valid email.', 400, 'email');
  const phone = body.phone ? normalizePhone(body.phone) : null;
  if (body.phone && !phone) throw new InputError('Enter a valid 10-digit mobile number.', 400, 'phone');
  const clashEmail = await adminDB.user.findFirst({ where: { email, id: { not: userId } }, select: { id: true } });
  if (clashEmail) throw new InputError('Another account already uses this email.', 409, 'email');
  if (phone) {
    const clashPhone = await adminDB.user.findFirst({ where: { phone: { in: phoneVariants(phone) }, id: { not: userId } }, select: { id: true } });
    if (clashPhone) throw new InputError('Another account already uses this mobile number.', 409, 'phone');
  }
  await adminDB.user.update({ where: { id: userId }, data: { name, email, phone } });
  return { name, email, phone: phone ?? '' };
}

export async function changePassword(userId: string, body: Record<string, unknown>) {
  const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const next = typeof body.newPassword === 'string' ? body.newPassword : '';
  const u = await adminDB.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!u) throw new InputError('Account not found.', 404);
  if (!current || !(await bcrypt.compare(current, u.passwordHash))) throw new InputError('Your current password is not correct.', 400, 'currentPassword');
  const problem = passwordProblem(next);
  if (problem) throw new InputError(problem, 400, 'newPassword');
  if (next !== body.confirmPassword) throw new InputError('The two new passwords don’t match.', 400, 'confirmPassword');
  if (await bcrypt.compare(next, u.passwordHash)) throw new InputError('Use a password different from your current one.', 400, 'newPassword');
  await adminDB.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(next, 12) } });
  return { ok: true };
}

/* ───────── rules ───────── */

export const DEFAULT_RULES: GymRules = { reminderDays: 7, graceDays: 0, blockWithDues: false, awayDays: 7 };

const rulesCache = new Map<TenantPrismaClient, { at: number; rules: GymRules }>();

/** Cached for 30 s — rules are read on every check-in. */
export async function getRules(db: TenantPrismaClient): Promise<GymRules> {
  const hit = rulesCache.get(db);
  if (hit && Date.now() - hit.at < 30_000) return hit.rules;
  const raw = await readSetting<Record<string, unknown>>(db, 'membership_settings', {});
  const n = (v: unknown, d: number, min: number, max: number) => (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : d);
  const rules: GymRules = {
    reminderDays: n(raw.reminderDays ?? raw.expiryReminderDays, DEFAULT_RULES.reminderDays, 1, 30),
    graceDays: n(raw.graceDays ?? raw.gracePeriodDays, DEFAULT_RULES.graceDays, 0, 15),
    blockWithDues: raw.blockWithDues === true,
    awayDays: n(raw.awayDays, DEFAULT_RULES.awayDays, 3, 60),
  };
  rulesCache.set(db, { at: Date.now(), rules });
  return rules;
}

export async function saveRules(db: TenantPrismaClient, body: Record<string, unknown>): Promise<GymRules> {
  const int = (v: unknown, field: string, min: number, max: number, label: string) => {
    const x = Number(v);
    if (!Number.isInteger(x) || x < min || x > max) throw new InputError(`${label} must be between ${min} and ${max} days.`, 400, field);
    return x;
  };
  const rules: GymRules = {
    reminderDays: int(body.reminderDays, 'reminderDays', 1, 30, 'Reminder'),
    graceDays: int(body.graceDays, 'graceDays', 0, 15, 'Grace period'),
    blockWithDues: body.blockWithDues === true,
    awayDays: int(body.awayDays, 'awayDays', 3, 60, '“Not coming” after'),
  };
  await writeSetting(db, 'membership_settings', rules);
  rulesCache.delete(db);
  return rules;
}

/* ───────── GYMENT subscription ───────── */

export async function getSubscription(db: TenantPrismaClient, gymId: string): Promise<SubscriptionInfo> {
  const [ent, subs, members, trainers, staff] = await Promise.all([
    getGymEntitlements(gymId),
    adminDB.gymSubscription.findMany({ where: { gymId }, orderBy: { startDate: 'desc' }, take: 12, include: { plan: { select: { name: true } } } }),
    db.member.count({ where: { status: { not: 'INACTIVE' } } }),
    db.trainer.count({ where: { status: { not: 'INACTIVE' } } }),
    adminDB.gymUser.groupBy({ by: ['role'], where: { gymId, status: 'ACTIVE' }, _count: true }),
  ]);
  const role = (r: string) => staff.find((s) => s.role === r)?._count ?? 0;
  const lim = (k: LimitKey) => (ent ? limitNumber(ent.limits, k) : null);
  const cur = subs.find((s) => s.status !== 'CANCELLED') ?? subs[0];
  const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const bills: GymBill[] = subs.map((s) => ({
    id: s.id,
    invoiceNo: s.invoiceNo,
    planName: s.plan.name,
    period: `${fmt(s.startDate)} – ${fmt(s.renewalDate)}`,
    amount: Number(s.price),
    paid: Number(s.amountPaid),
    status: s.paymentStatus,
    dueDate: s.dueDate?.toISOString() ?? null,
  }));
  return {
    planName: ent?.planName ?? cur?.plan.name ?? '—',
    status: ent?.subscriptionStatus ?? cur?.status ?? 'EXPIRED',
    price: cur ? Number(cur.price) : 0,
    cycle: cur?.billingCycle === 'YEARLY' ? 'year' : 'month',
    renewalDate: cur?.renewalDate.toISOString() ?? null,
    analytics: ent ? ANALYTICS_LEVEL_INFO[ent.analyticsLevel].label : 'Basic',
    features: VALID_FEATURE_KEYS.map((k) => ({ key: k, label: FEATURE_LABELS[k] ?? k, on: !!ent?.enabledFeatures[k] })),
    usage: [
      { key: 'members', label: 'Members', used: members, max: lim('Max Members') },
      { key: 'trainers', label: 'Trainers', used: trainers, max: lim('Max Trainers') },
      { key: 'desk', label: 'Front desk staff', used: role('RECEPTIONIST'), max: lim('Max Receptionists') },
      { key: 'admins', label: 'Admins', used: role('GYM_ADMIN'), max: lim('Max Admins') },
    ],
    bills,
  };
}
