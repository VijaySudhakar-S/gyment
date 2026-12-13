/**
 * Dealer money rules: pure functions only (no database), so they are easy to test.
 * All money is worked out in paise (whole numbers) to avoid rounding drift.
 */
import type { DealerLevel, DealerSettings } from '@/types/dealer';

/** Shown on /partner/terms and saved when a partner applies. Bump when the terms change. */
export const PARTNER_TERMS_VERSION = '2026-12-13';

export const DEFAULT_DEALER_SETTINGS: DealerSettings = {
  enabled: true,
  rate1: 20,
  rate2: 25,
  rate3: 30,
  tier2Gyms: 10,
  tier3Gyms: 25,
  bonus: 300,
  holdDays: 15,
  minPayout: 500,
  months: 0,
  demoGymId: null,
};

const DAY = 86_400_000;
export const toPaise = (rupees: number) => Math.round(rupees * 100);
export const fromPaise = (paise: number) => Math.round(paise) / 100;

/** Starter → Silver → Gold by the number of gyms that are paying right now. */
export function levelFor(payingGyms: number, s: DealerSettings): DealerLevel {
  if (payingGyms >= s.tier3Gyms) return { key: 'gold', label: 'Gold', rate: s.rate3, nextAt: null, nextLabel: null, nextRate: null };
  if (payingGyms >= s.tier2Gyms) return { key: 'silver', label: 'Silver', rate: s.rate2, nextAt: s.tier3Gyms, nextLabel: 'Gold', nextRate: s.rate3 };
  return { key: 'starter', label: 'Starter', rate: s.rate1, nextAt: s.tier2Gyms, nextLabel: 'Silver', nextRate: s.rate2 };
}

/** Commission in paise for one gym payment (rounded down to the rupee, never negative). */
export function commissionPaise(paymentPaise: number, ratePct: number) {
  if (paymentPaise <= 0 || ratePct <= 0) return 0;
  return Math.floor((paymentPaise * ratePct) / 100 / 100) * 100;
}

/** Still inside the commission window? months = 0 → always. */
export function withinWindow(linkedAt: Date, paidAt: Date, months: number) {
  if (months <= 0) return true;
  const end = new Date(linkedAt);
  end.setMonth(end.getMonth() + months);
  return paidAt < end;
}

/** When a commission created now may be paid (after the refund window). */
export const readyDate = (from: Date, holdDays: number) => new Date(from.getTime() + Math.max(0, holdDays) * DAY);

/** What one gym payment earns: commission (+ first-payment bonus). Amounts in paise. */
export function earningsFor(opts: {
  paymentPaise: number;
  payingGyms: number;
  bonusGiven: boolean;
  linkedAt: Date;
  paidAt: Date;
  settings: DealerSettings;
}) {
  const { settings: s } = opts;
  if (!s.enabled || opts.paymentPaise <= 0 || !withinWindow(opts.linkedAt, opts.paidAt, s.months)) return { rate: 0, commission: 0, bonus: 0 };
  const rate = levelFor(opts.payingGyms, s).rate;
  return {
    rate,
    commission: commissionPaise(opts.paymentPaise, rate),
    bonus: !opts.bonusGiven && s.bonus > 0 ? toPaise(s.bonus) : 0,
  };
}

/** India financial year (Apr–Mar) start for a date. */
export function fyStart(d = new Date()) {
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return new Date(y, 3, 1);
}

/* ── dealer code: GYM-<NAME><2 digits> ── */
export function codeBase(name: string) {
  const letters = name.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
  return `GYM-${letters.length >= 3 ? letters : `${letters}PRT`.slice(0, 4)}`;
}
export const CODE_RE = /^GYM-[A-Z]{3,5}\d{2,3}$/;
export const cleanCode = (v: unknown) => (typeof v === 'string' ? v.trim().toUpperCase().replace(/\s+/g, '') : '');
