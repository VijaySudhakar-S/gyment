/**
 * Dealer sign-in: apply with mobile + 6-digit PIN → super admin approves → mobile + PIN.
 * No SMS (free). Five wrong PINs lock the account for 15 minutes.
 */
import bcrypt from 'bcryptjs';
import { adminDB } from '@/lib/db/prisma';
import { generateLoginToken, verifyRefreshToken } from '@/lib/auth/jwt';
import { normalizePhone } from '@/lib/gyms/validate';
import { PARTNER_TERMS_VERSION, codeBase } from './rules';
import { getDealerSettings } from './commission';
import type { DealerApplyRequest, DealerSession } from '@/types/dealer';

export class DealerError extends Error {
  constructor(message: string, public http = 400, public field: string | null = null, public code: string | null = null) {
    super(message);
  }
}

const PIN_RE = /^\d{6}$/;
const LOCK_AFTER = 5;
const LOCK_MS = 15 * 60 * 1000;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const weakPin = (p: string) => /^(\d)\1{5}$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A unique, readable code from the name: GYM-RAVI24. */
async function newCode(name: string) {
  const base = codeBase(name);
  for (let i = 0; i < 40; i++) {
    const code = `${base}${String(10 + Math.floor(Math.random() * (i < 20 ? 90 : 900)))}`;
    if (!(await adminDB.dealer.findUnique({ where: { code }, select: { id: true } }))) return code;
  }
  throw new DealerError('Please try again.', 409);
}

export async function applyAsDealer(body: Partial<DealerApplyRequest>) {
  if (typeof body.website === 'string' && body.website.trim()) throw new DealerError('Could not send your application.', 400);
  const s = await getDealerSettings();
  if (!s.enabled) throw new DealerError('The partner program is not open right now.', 403, null, 'CLOSED');
  const name = text(body.name, 80);
  if (name.length < 3) throw new DealerError('Enter your full name.', 400, 'name');
  const phone = normalizePhone(body.phone);
  if (!phone) throw new DealerError('Enter a valid 10-digit mobile number.', 400, 'phone');
  const email = text(body.email, 120).toLowerCase();
  if (email && !EMAIL.test(email)) throw new DealerError('Enter a valid email or leave it empty.', 400, 'email');
  const city = text(body.city, 60);
  if (city.length < 2) throw new DealerError('Enter your city.', 400, 'city');
  const pin = typeof body.pin === 'string' ? body.pin : '';
  if (!PIN_RE.test(pin)) throw new DealerError('Your PIN must be 6 digits.', 400, 'pin');
  if (weakPin(pin)) throw new DealerError('That PIN is too easy to guess. Try a different one.', 400, 'pin');
  if (body.confirmPin !== pin) throw new DealerError('The two PINs don’t match.', 400, 'confirmPin');

  if (body.acceptTerms !== true) throw new DealerError('Please read and accept the partner terms.', 400, 'acceptTerms');

  const existing = await adminDB.dealer.findUnique({ where: { phone }, select: { status: true } });
  if (existing) {
    const msg =
      existing.status === 'PENDING' ? 'You’ve already applied. We’ll call you soon.' :
      existing.status === 'REJECTED' ? 'This mobile number already applied. Please contact us.' :
      'You’re already a partner. Log in instead.';
    throw new DealerError(msg, 409, 'phone', existing.status);
  }
  const dealer = await adminDB.dealer.create({
    data: {
      code: await newCode(name),
      name,
      phone,
      email: email || null,
      city,
      area: text(body.area, 80) || null,
      about: text(body.about, 500) || null,
      pinHash: await bcrypt.hash(pin, 10),
      termsAcceptedAt: new Date(),
      termsVersion: PARTNER_TERMS_VERSION,
    },
    select: { id: true, name: true },
  }).catch((e: { code?: string }) => {
    if (e?.code === 'P2002') throw new DealerError('You’ve already applied with this mobile number.', 409, 'phone');
    throw e;
  });
  await adminDB.auditLog.create({
    data: { type: 'CREATE', action: `Partner application: ${name}`, details: `${phone} · ${city}`, entityType: 'Dealer', entityId: dealer.id },
  }).catch(() => undefined);
  return { name: dealer.name };
}

function session(d: { id: string; name: string; code: string; phone: string }): DealerSession {
  const t = generateLoginToken({ id: d.id, email: `${d.phone}@dealer.gyment`, name: d.name, role: 'DEALER' });
  return { token: t.token, refreshToken: t.refreshtoken, dealer: { id: d.id, name: d.name, code: d.code } };
}

export async function dealerLogin(rawPhone: unknown, pin: unknown): Promise<DealerSession> {
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new DealerError('Enter your 10-digit mobile number.', 400, 'phone');
  if (typeof pin !== 'string' || !PIN_RE.test(pin)) throw new DealerError('Enter your 6-digit PIN.', 400, 'pin');
  const d = await adminDB.dealer.findUnique({ where: { phone } });
  // same message for "no account" and "wrong PIN": don't reveal who is a partner
  if (!d) throw new DealerError('Wrong mobile number or PIN.', 401, 'pin');
  if (d.lockedUntil && d.lockedUntil > new Date()) {
    const mins = Math.max(1, Math.ceil((d.lockedUntil.getTime() - Date.now()) / 60000));
    throw new DealerError(`Too many wrong PINs. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`, 429, 'pin', 'LOCKED');
  }
  if (!(await bcrypt.compare(pin, d.pinHash))) {
    const n = d.failedCount + 1;
    await adminDB.dealer.update({ where: { id: d.id }, data: n >= LOCK_AFTER ? { failedCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { failedCount: n } });
    throw new DealerError('Wrong mobile number or PIN.', 401, 'pin');
  }
  if (d.status === 'PENDING') throw new DealerError('Your application is being reviewed. We’ll call you soon.', 403, null, 'PENDING');
  if (d.status === 'REJECTED') throw new DealerError(d.rejectReason ? `Your application was not approved: ${d.rejectReason}` : 'Your application was not approved.', 403, null, 'REJECTED');
  if (d.status === 'SUSPENDED') throw new DealerError('Your partner account is paused. Please contact us.', 403, null, 'SUSPENDED');
  await adminDB.dealer.update({ where: { id: d.id }, data: { failedCount: 0, lockedUntil: null, lastSeenAt: new Date() } });
  return session(d);
}

export async function refreshDealer(refreshToken: unknown): Promise<DealerSession> {
  if (typeof refreshToken !== 'string' || !refreshToken) throw new DealerError('Please sign in again.', 401);
  let decoded: { id?: string; role?: string; typ?: string };
  try {
    decoded = await verifyRefreshToken(refreshToken);
  } catch {
    throw new DealerError('Please sign in again.', 401);
  }
  if (decoded.role !== 'DEALER' || !decoded.id) throw new DealerError('Please sign in again.', 401);
  const d = await adminDB.dealer.findUnique({ where: { id: decoded.id } });
  if (!d || d.status !== 'ACTIVE') throw new DealerError('Please sign in again.', 401);
  await adminDB.dealer.update({ where: { id: d.id }, data: { lastSeenAt: new Date() } });
  return session(d);
}

export async function changeDealerPin(dealerId: string, body: { currentPin?: unknown; pin?: unknown; confirmPin?: unknown }) {
  const d = await adminDB.dealer.findUnique({ where: { id: dealerId }, select: { pinHash: true } });
  if (!d) throw new DealerError('Account not found.', 404);
  if (typeof body.currentPin !== 'string' || !(await bcrypt.compare(body.currentPin, d.pinHash))) throw new DealerError('Your current PIN is wrong.', 400, 'currentPin');
  const pin = typeof body.pin === 'string' ? body.pin : '';
  if (!PIN_RE.test(pin)) throw new DealerError('Your new PIN must be 6 digits.', 400, 'pin');
  if (weakPin(pin)) throw new DealerError('That PIN is too easy to guess. Try a different one.', 400, 'pin');
  if (body.confirmPin !== pin) throw new DealerError('The two PINs don’t match.', 400, 'confirmPin');
  await adminDB.dealer.update({ where: { id: dealerId }, data: { pinHash: await bcrypt.hash(pin, 10) } });
  return { ok: true };
}
