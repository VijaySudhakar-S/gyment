import type { CreateGymClean, UpdateGymClean } from '@/types/gym';
export type { CreateGymClean, UpdateGymClean };
/**
 * Pure validation for "Add gym". No database here, so it's unit-tested.
 */

export class GymInputError extends Error {
  field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

export const TRIAL_DAYS_DEFAULT = 14;
export const TRIAL_DAYS_MAX = 60;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Indian mobile → 10 digits. Accepts "+91 98765 43210", "098765-43210", "9876543210". */
export function normalizePhone(raw: unknown): string | null {
  const digits = String(raw ?? '').replace(/\D/g, '');
  let d = digits;
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** Every spelling an existing account might have stored for the same number. */
export function phoneVariants(tenDigits: string): string[] {
  return [tenDigits, `+91${tenDigits}`, `+91 ${tenDigits}`, `91${tenDigits}`, `0${tenDigits}`];
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export function validateCreateGym(body: Record<string, unknown>): CreateGymClean {
  const name = text(body.name, 120);
  if (name.length < 2) throw new GymInputError('Enter the gym name', 'name');

  const adminName = text(body.adminName, 100);
  if (adminName.length < 2) throw new GymInputError('Enter the owner’s name', 'adminName');

  const adminEmail = text(body.adminEmail, 160).toLowerCase();
  if (!EMAIL_RE.test(adminEmail)) throw new GymInputError('Enter a valid email address', 'adminEmail');

  const adminPhone = normalizePhone(body.adminPhone);
  if (!adminPhone) throw new GymInputError('Enter a valid 10-digit mobile number', 'adminPhone');

  const planId = text(body.planId, 100);
  if (!planId) throw new GymInputError('Choose a plan', 'planId');

  const cycle = body.billingCycle === 'YEARLY' ? 'YEARLY' : 'MONTHLY';
  const mode = body.status === 'TRIAL' || body.mode === 'TRIAL' ? 'TRIAL' : 'PAID';

  let trialDays = TRIAL_DAYS_DEFAULT;
  if (mode === 'TRIAL' && body.trialDays !== undefined && body.trialDays !== null && body.trialDays !== '') {
    const n = Number(body.trialDays);
    if (!Number.isInteger(n) || n < 1 || n > TRIAL_DAYS_MAX) throw new GymInputError(`Trial length must be 1–${TRIAL_DAYS_MAX} days`, 'trialDays');
    trialDays = n;
  }

  let price: number | null = null;
  if (mode === 'PAID' && body.price !== undefined && body.price !== null && body.price !== '') {
    const p = Number(body.price);
    if (!Number.isFinite(p) || p < 0 || Math.abs(p * 100 - Math.round(p * 100)) > 1e-6) throw new GymInputError('Enter a valid amount', 'price');
    price = p;
  }

  const pincodeRaw = text(body.pincode, 10);
  if (pincodeRaw && !/^\d{6}$/.test(pincodeRaw)) throw new GymInputError('PIN code must be 6 digits', 'pincode');

  const pw = typeof body.password === 'string' ? body.password.trim() : '';
  if (pw && pw.length < 8) throw new GymInputError('Password must be at least 8 characters', 'password');

  const city = text(body.city, 80) || null;
  return {
    name,
    location: text(body.location, 120) || city || 'Main branch',
    address: text(body.address, 300) || null,
    city,
    state: text(body.state, 80) || null,
    pincode: pincodeRaw || null,
    adminName,
    adminEmail,
    adminPhone,
    planId,
    cycle,
    mode,
    trialDays,
    price,
    password: pw || null,
  };
}

/** Period end: trial = start + N days; paid = start + 1 month / 1 year (month-end safe). */
export function periodEnd(start: Date, mode: 'TRIAL' | 'PAID', cycle: 'MONTHLY' | 'YEARLY', trialDays: number): Date {
  const d = new Date(start);
  if (mode === 'TRIAL') {
    d.setDate(d.getDate() + trialDays);
    return d;
  }
  const day = d.getDate();
  if (cycle === 'YEARLY') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  // 31 Jan + 1 month would roll into March — clamp to the last day of the target month
  if (d.getDate() !== day) d.setDate(0);
  return d;
}

/** Edit gym details. Only fields present in the body change; empty optional fields clear. Status is not editable here. */
export function validateUpdateGym(body: Record<string, unknown>): UpdateGymClean {
  if (body.status !== undefined) {
    throw new GymInputError('Status can’t be changed here — use Suspend / Activate, or Renew.', 'status');
  }
  const out: UpdateGymClean = {};
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined;
  const opt = (k: string, max: number) => (text(body[k], max) || null);

  if (has('name')) {
    const v = text(body.name, 120);
    if (v.length < 2) throw new GymInputError('Enter the gym name', 'name');
    out.name = v;
  }
  if (has('location')) out.location = text(body.location, 120) || 'Main branch';
  if (has('address')) out.address = opt('address', 300);
  if (has('city')) out.city = opt('city', 80);
  if (has('state')) out.state = opt('state', 80);
  if (has('pincode')) {
    const v = text(body.pincode, 10);
    if (v && !/^\d{6}$/.test(v)) throw new GymInputError('PIN code must be 6 digits', 'pincode');
    out.pincode = v || null;
  }
  if (has('ownerName')) {
    const v = text(body.ownerName, 100);
    if (v.length < 2) throw new GymInputError('Enter the owner’s name', 'ownerName');
    out.ownerName = v;
  }
  for (const k of ['ownerPhone', 'contactPhone'] as const) {
    if (has(k)) {
      const raw = text(body[k], 20);
      if (!raw) out[k] = null;
      else {
        const p = normalizePhone(raw);
        if (!p) throw new GymInputError('Enter a valid 10-digit mobile number', k);
        out[k] = p;
      }
    }
  }
  if (has('contactEmail')) {
    const v = text(body.contactEmail, 160).toLowerCase();
    if (v && !EMAIL_RE.test(v)) throw new GymInputError('Enter a valid email address', 'contactEmail');
    out.contactEmail = v || null;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Identifiers                                                        */
/* ------------------------------------------------------------------ */

/**
 * Postgres schema for a new gym: <gym-name-slug>_<YYYYMMDD>_<4 random digits>, e.g. iron_den_fitness_20261205_4821.
 * Lowercase letters, digits and underscores only (safe unquoted), starts with a letter, ≤ 63 chars (Postgres limit).
 */
export function schemaNameFor(gymName: string, date: Date, rand4: number): string {
  let slug = gymName
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
    .replace(/_+$/g, '');
  if (!slug || !/^[a-z]/.test(slug)) slug = `gym_${slug}`.replace(/_+$/g, '');
  const ymd = date.toISOString().slice(0, 10).replace(/-/g, '');
  const r = String(Math.abs(Math.floor(rand4)) % 10000).padStart(4, '0');
  return `${slug}_${ymd}_${r}`;
}

/** Short public gym code, e.g. GYM-K7Q2MX. No 0/O/1/I/L so it can be read out over the phone. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function gymCodeFrom(bytes: Uint8Array | number[]): string {
  return 'GYM-' + Array.from(bytes).slice(0, 6).map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
