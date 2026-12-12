/**
 * Billing domain types — shared by the billing engine (lib/billing), the API and the UI.
 * Money is in rupees unless a field name says Paise.
 */

export type PaymentMethodKey = 'UPI' | 'BANK_TRANSFER' | 'CASH' | 'CHEQUE' | 'CARD' | 'RAZORPAY' | 'OTHER';

export type InvoiceStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'WAIVED';

export type SubStatus = 'ACTIVE' | 'TRIAL' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';

export interface PaymentInput {
  amount: unknown;
  method: unknown;
  reference?: unknown;
  paidAt?: unknown;
  note?: unknown;
}

export interface CleanPayment {
  amountPaise: number;
  method: PaymentMethodKey;
  reference: string | null;
  paidAt: Date;
  note: string | null;
}

export interface PeriodState {
  status: SubStatus;
  startDate: Date | string;
  renewalDate: Date | string;
  dueDate?: Date | string | null;
  paymentStatus: InvoiceStatus;
  /** Another live period starts on/after this one ends (an early renewal). */
  hasNextPeriod: boolean;
}

export interface Evaluation {
  status: SubStatus;
  /** Gym should be suspended (no other live period). */
  suspend: boolean;
  reason: 'OK' | 'UNPAID' | 'PERIOD_ENDED' | 'SUPERSEDED' | 'UNCHANGED';
  /** Last day the gym keeps working, when in grace. */
  graceEndsOn: string | null;
}

export type BillingFlag = 'PAID' | 'WAIVED' | 'PENDING' | 'PARTIAL' | 'OVERDUE' | 'DUE_SOON' | 'FREE' | 'NOT_BILLED';

export interface UpgradeInput {
  current: {
    status: SubStatus;
    planId: string;
    price: number;
    cycle: 'MONTHLY' | 'YEARLY';
    amountPaid: number;
    paymentStatus: InvoiceStatus;
    startDate: Date | string;
    renewalDate: Date | string;
  } | null;
  /** Any unpaid, non-cancelled invoice for the gym (any period) */
  hasUnpaidInvoice: boolean;
  /** A future period already exists (early renewal) */
  hasQueuedRenewal: boolean;
  newPlan: { id: string; price: number; cycle: 'MONTHLY' | 'YEARLY'; isActive: boolean };
  today: string;
}

export interface UpgradeQuote {
  allowed: boolean;
  /** Why not, in words the Super Admin can act on */
  reason: string | null;
  totalDays: number;
  daysRemaining: number;
  /** Value of the unused, PAID part of the current period */
  credit: number;
  newPrice: number;
  /** What the new invoice will be: newPrice − credit, never below 0 */
  netPayable: number;
}

export interface BillingConfig {
  graceDays: number;
  dueSoonDays: number;
  upiId: string | null;
  payeeName: string | null;
  bankDetails: string | null;
}

/**
 * Billing fields for a new subscription period.
 * Trials are waived; ₹0 periods are paid; everything else is a pending invoice due on its start date.
 */
export interface NewPeriodBilling {
  paymentStatus: InvoiceStatus;
  amountPaid: number;
  dueDate: Date;
  invoiceNo: string | null;
  waivedReason?: string;
  waivedAt?: Date;
}

export interface RecordPaymentOptions {
  subscriptionId: string;
  input: PaymentInput;
  actorAdminId: string | null;
  /** Razorpay webhook path */
  provider?: 'MANUAL' | 'RAZORPAY';
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  rawPayload?: unknown;
}

export interface UpgradePreview extends UpgradeQuote {
  currentPlanName: string | null;
  currentCycle: 'MONTHLY' | 'YEARLY' | null;
  currentEnds: string | null;
  newPlanName: string;
  cycle: 'MONTHLY' | 'YEARLY';
  newEnds: string;
}

/** GET /gymadmin/billing — the gym's GYMENT bill, shown in the banner. */
export type GymBillingState = 'OK' | 'DUE_SOON' | 'PAYMENT_DUE' | 'GRACE' | 'EXPIRED';

export interface GymBillingStatus {
  isOwner: boolean;
  state: GymBillingState;
  planName: string | null;
  subscriptionStatus: string;
  isTrial: boolean;
  /** only free trials so far — show "trial ended, contact us" instead of payment wording */
  wasTrial: boolean;
  contact: import('./support').SupportContact;
  renewalDate: string | null;
  deadline: string | null;
  daysLeft: number | null;
  amountDue: number | null;
  invoiceNo: string | null;
  payTo: { upiId: string | null; payeeName: string | null; bankDetails: string | null } | null;
}
