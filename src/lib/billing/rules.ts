import type { PaymentMethodKey, InvoiceStatus, SubStatus, PaymentInput, CleanPayment, PeriodState, Evaluation, BillingFlag, UpgradeInput, UpgradeQuote } from '@/types/billing';
export type { PaymentMethodKey, InvoiceStatus, SubStatus, PaymentInput, CleanPayment, PeriodState, Evaluation, BillingFlag, UpgradeInput, UpgradeQuote };
/**
 * Pure billing rules. No database here, so every rule is unit-tested.
 * Money is handled in paise (integers) to avoid floating-point drift.
 * Calendar days are Asia/Kolkata days, whatever the server's timezone.
 */

export const PAYMENT_METHODS = ['UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD', 'RAZORPAY', 'OTHER'] as const satisfies readonly PaymentMethodKey[];

/** Manual entry can't claim to be a gateway payment. */
export const MANUAL_METHODS: PaymentMethodKey[] = ['UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD', 'OTHER'];

/** Methods where a transaction id / cheque no. is mandatory (and must be unique). */
export const REFERENCE_REQUIRED: PaymentMethodKey[] = ['UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'RAZORPAY'];

export const MAX_GRACE_DAYS = 60;

export function toPaise(v: unknown): number {
  const n = typeof v === 'string' ? Number(v.trim()) : Number(v);
  if (!Number.isFinite(n)) return NaN;
  return Math.round(n * 100);
}

export const fromPaise = (p: number) => Math.round(p) / 100;

const IST = 'Asia/Kolkata';
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit' });

/** 'YYYY-MM-DD' of the instant in India. */
export function istDay(d: Date | string | number): string {
  return dayFmt.format(new Date(d));
}

/** Add whole days to a 'YYYY-MM-DD' string. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Whole days from a to b ('YYYY-MM-DD'); positive when b is later. */
export function daysBetween(a: string, b: string): number {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86_400_000);
}

export function derivePaymentStatus(pricePaise: number, paidPaise: number, waived = false): InvoiceStatus {
  if (waived) return 'WAIVED';
  if (pricePaise <= 0 || paidPaise >= pricePaise) return 'PAID';
  if (paidPaise > 0) return 'PARTIAL';
  return 'PENDING';
}

export function outstandingPaise(pricePaise: number, paidPaise: number, status: InvoiceStatus): number {
  if (status === 'WAIVED' || status === 'PAID') return 0;
  return Math.max(0, pricePaise - paidPaise);
}

export class BillingRuleError extends Error {
  field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

/**
 * Validate a payment against what's still owed.
 * `allowGateway` lets the Razorpay webhook use method RAZORPAY.
 */
export function validatePayment(
  input: PaymentInput,
  ctx: { remainingPaise: number; invoiceStatus: InvoiceStatus; subStatus: SubStatus; now?: Date; allowGateway?: boolean },
): CleanPayment {
  const now = ctx.now ?? new Date();
  if (ctx.subStatus === 'CANCELLED') throw new BillingRuleError('This subscription was cancelled. Payments can’t be recorded against it.');
  if (ctx.invoiceStatus === 'WAIVED') throw new BillingRuleError('This invoice was waived. Nothing is owed.');
  if (ctx.remainingPaise <= 0) throw new BillingRuleError('This invoice is already fully paid.');

  const raw = typeof input.amount === 'string' ? input.amount.trim() : input.amount;
  if (raw === '' || raw === null || raw === undefined) throw new BillingRuleError('Enter the amount received.', 'amount');
  const amountNum = Number(raw);
  if (!Number.isFinite(amountNum)) throw new BillingRuleError('Amount must be a number.', 'amount');
  if (Math.abs(Math.round(amountNum * 100) - amountNum * 100) > 1e-6)
    throw new BillingRuleError('Amount can have at most 2 decimal places.', 'amount');
  const amountPaise = Math.round(amountNum * 100);
  if (amountPaise <= 0) throw new BillingRuleError('Amount must be more than zero.', 'amount');
  if (amountPaise > ctx.remainingPaise)
    throw new BillingRuleError(`Amount is more than what’s owed (₹${fromPaise(ctx.remainingPaise).toLocaleString('en-IN')}).`, 'amount');

  const method = String(input.method ?? '').toUpperCase() as PaymentMethodKey;
  const allowed = ctx.allowGateway ? PAYMENT_METHODS : MANUAL_METHODS;
  if (!allowed.includes(method)) throw new BillingRuleError('Choose a valid payment method.', 'method');

  const reference = typeof input.reference === 'string' ? input.reference.trim().slice(0, 100) : '';
  if (REFERENCE_REQUIRED.includes(method) && !reference)
    throw new BillingRuleError(method === 'CHEQUE' ? 'Enter the cheque number.' : 'Enter the transaction / UTR reference.', 'reference');

  let paidAt = now;
  if (input.paidAt !== undefined && input.paidAt !== null && input.paidAt !== '') {
    paidAt = new Date(String(input.paidAt));
    if (Number.isNaN(paidAt.getTime())) throw new BillingRuleError('Payment date is invalid.', 'paidAt');
  }
  if (istDay(paidAt) > istDay(now)) throw new BillingRuleError('Payment date can’t be in the future.', 'paidAt');
  if (daysBetween(istDay(paidAt), istDay(now)) > 365) throw new BillingRuleError('Payment date is more than a year ago.', 'paidAt');

  const note = typeof input.note === 'string' && input.note.trim() ? input.note.trim().slice(0, 500) : null;
  return { amountPaise, method, reference: reference || null, paidAt, note };
}

export function requireReason(reason: unknown, what = 'reason'): string {
  const r = typeof reason === 'string' ? reason.trim() : '';
  if (r.length < 3) throw new BillingRuleError(`Enter a ${what} (at least 3 characters).`, 'reason');
  return r.slice(0, 500);
}

/**
 * Where a subscription period should be today.
 *  - Unpaid past its due date, or ended with no next period → PAST_DUE for `graceDays`, then EXPIRED + suspend.
 *  - Ended but a next period exists → EXPIRED quietly (it was replaced).
 */
export function evaluatePeriod(p: PeriodState, today: string, graceDays: number): Evaluation {
  if (p.status === 'CANCELLED' || p.status === 'EXPIRED')
    return { status: p.status, suspend: false, reason: 'UNCHANGED', graceEndsOn: null };

  const grace = Math.min(Math.max(0, Math.floor(graceDays)), MAX_GRACE_DAYS);
  const end = istDay(p.renewalDate);
  const ended = today > end;
  if (ended && p.hasNextPeriod) return { status: 'EXPIRED', suspend: false, reason: 'SUPERSEDED', graceEndsOn: null };

  const unpaid = p.paymentStatus === 'PENDING' || p.paymentStatus === 'PARTIAL';
  const due = istDay(p.dueDate ?? p.startDate);
  const candidates: { since: string; reason: Evaluation['reason'] }[] = [];
  if (unpaid && today > due) candidates.push({ since: due, reason: 'UNPAID' });
  if (ended) candidates.push({ since: end, reason: 'PERIOD_ENDED' });
  if (candidates.length === 0) {
    const base = p.status === 'TRIAL' ? 'TRIAL' : 'ACTIVE';
    return { status: base, suspend: false, reason: 'OK', graceEndsOn: null };
  }
  candidates.sort((a, b) => (a.since < b.since ? -1 : 1));
  const first = candidates[0];
  const graceEndsOn = addDays(first.since, grace);
  if (today > graceEndsOn) return { status: 'EXPIRED', suspend: true, reason: first.reason, graceEndsOn };
  return { status: 'PAST_DUE', suspend: false, reason: first.reason, graceEndsOn };
}

/** One badge for tables: what the Super Admin needs to act on. */
export function billingFlag(
  p: { price: number; paymentStatus: InvoiceStatus; status: SubStatus; renewalDate: Date | string; dueDate?: Date | string | null; startDate: Date | string; hasNextPeriod?: boolean },
  today: string,
  dueSoonDays: number,
): BillingFlag {
  if (p.paymentStatus === 'WAIVED') return 'WAIVED';
  // A cancelled period no longer bills anything that wasn't already paid
  if (p.status === 'CANCELLED' && p.paymentStatus !== 'PAID') return 'NOT_BILLED';
  const unpaid = p.paymentStatus === 'PENDING' || p.paymentStatus === 'PARTIAL';
  if (unpaid && today > istDay(p.dueDate ?? p.startDate)) return 'OVERDUE';
  if (unpaid) return p.paymentStatus;
  if (p.status === 'PAST_DUE') return 'OVERDUE';
  const live = p.status === 'ACTIVE' || p.status === 'TRIAL';
  if (live && !p.hasNextPeriod) {
    const left = daysBetween(today, istDay(p.renewalDate));
    if (left >= 0 && left <= dueSoonDays) return 'DUE_SOON';
  }
  return p.price <= 0 ? 'FREE' : 'PAID';
}

/** GYM-INV-2026-00042 / GYM-RCT-2026-00042 */
export function formatDocNo(kind: 'INV' | 'RCT', seq: number, at: Date = new Date()): string {
  return `GYM-${kind}-${istDay(at).slice(0, 4)}-${String(seq).padStart(5, '0')}`;
}

/* ------------------------------------------------------------------ */
/* Mid-period upgrade                                                 */
/* ------------------------------------------------------------------ */

/** Monthly-equivalent price, so a yearly plan can be compared with a monthly one. */
export const monthlyEquivalent = (price: number, cycle: 'MONTHLY' | 'YEARLY') => (cycle === 'YEARLY' ? price / 12 : price);

/**
 * Upgrades only: moving to a plan that costs more per month, from a paid, running period.
 * Downgrades and switches happen at renewal. Credit is based on what was actually paid.
 */
export function quoteUpgrade(i: UpgradeInput): UpgradeQuote {
  const base = { totalDays: 0, daysRemaining: 0, credit: 0, newPrice: i.newPlan.price, netPayable: i.newPlan.price };
  const no = (reason: string): UpgradeQuote => ({ ...base, allowed: false, reason });
  const c = i.current;

  if (!i.newPlan.isActive) return no('That plan is disabled.');
  if (!c) return no('This gym has no running subscription. Use Renew to start one.');
  if (c.status === 'TRIAL') return no('Trials don’t have anything to upgrade from. Use Renew to convert the trial to a paid plan.');
  if (c.status !== 'ACTIVE') return no('The subscription isn’t active (grace or expired). Use Renew instead.');
  if (i.hasUnpaidInvoice) return no('This gym has an unpaid invoice. Record or waive it before upgrading.');
  if (i.hasQueuedRenewal) return no('A renewal is already queued. Choose the bigger plan for that renewal instead.');
  if (c.planId === i.newPlan.id && c.cycle === i.newPlan.cycle) return no('That’s the current plan.');
  if (monthlyEquivalent(i.newPlan.price, i.newPlan.cycle) <= monthlyEquivalent(c.price, c.cycle)) {
    return no('Only upgrades to a higher-priced plan can happen mid-period. Downgrades take effect at renewal.');
  }

  const start = istDay(c.startDate);
  const end = istDay(c.renewalDate);
  const totalDays = Math.max(1, daysBetween(start, end));
  const daysRemaining = Math.min(totalDays, Math.max(0, daysBetween(i.today, end)));
  const paid = c.paymentStatus === 'WAIVED' ? 0 : Math.max(0, c.amountPaid);
  const credit = Math.floor((paid * daysRemaining) / totalDays); // whole rupees, rounded down so we never over-credit
  const netPayable = Math.max(0, Math.round((i.newPlan.price - credit) * 100) / 100);
  return { allowed: true, reason: null, totalDays, daysRemaining, credit, newPrice: i.newPlan.price, netPayable };
}
