import type { BillingConfig, BillingFlag, InvoiceStatus, PaymentMethodKey, UpgradePreview } from './billing';

export type BillingCycle = 'MONTHLY' | 'YEARLY';
export type SubscriptionStatus = 'ACTIVE' | 'TRIAL' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
export type { UpgradePreview };

export interface SubscriptionItem {
  id: string;
  gymId: string;
  gymName: string;
  gymCode: string;
  ownerName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  planId: string;
  planName: string;
  billingCycle: BillingCycle;
  status: SubscriptionStatus;
  startDate: string;
  renewalDate: string;
  price: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  // Billing
  invoiceNo?: string | null;
  paymentStatus?: InvoicePaymentStatus;
  amountPaid?: number;
  amountDue?: number;
  dueDate?: string | null;
  waivedReason?: string | null;
  billingFlag?: BillingFlag;
  /** The gym's newest non-cancelled period (renew / upgrade / extend act on this one) */
  isLatest?: boolean;
}

/** Same values as the billing engine — single source of truth in ./billing */
export type InvoicePaymentStatus = InvoiceStatus;
export type PaymentMethod = PaymentMethodKey;
export type { BillingFlag };

export interface SubscriptionPaymentItem {
  id: string;
  subscriptionId: string;
  gymId: string;
  amount: number;
  method: PaymentMethod;
  status: 'CAPTURED' | 'VOIDED' | 'REFUNDED';
  reference: string | null;
  paidAt: string;
  note: string | null;
  receiptNo: string;
  provider: 'MANUAL' | 'RAZORPAY';
  recordedBy: string | null;
  voidedReason: string | null;
  voidedAt: string | null;
  createdAt: string;
}

export interface RecordPaymentPayload {
  amount: number | string;
  method: PaymentMethod;
  reference?: string;
  paidAt?: string;
  note?: string;
}

/** Billing rules + where gyms pay (PlatformConfig). */
export type BillingSettings = BillingConfig;

export interface GymInvoice {
  id: string;
  planId: string;
  planName: string;
  notes: string | null;
  billingCycle: 'MONTHLY' | 'YEARLY';
  status: SubscriptionItem['status'];
  startDate: string;
  renewalDate: string;
  price: number;
  invoiceNo: string | null;
  paymentStatus: InvoicePaymentStatus;
  amountPaid: number;
  amountDue: number;
  dueDate: string | null;
  waivedReason: string | null;
  flag: BillingFlag;
  payments: SubscriptionPaymentItem[];
}

export interface GymBillingData {
  gym: { id: string; name: string; code: string; status: string };
  invoices: GymInvoice[];
  totals: { collected: number; outstanding: number };
  config: BillingSettings;
}

export interface SubscriptionKPIs {
  activeSubs: number;
  trialSubs: number;
  expiringSubs: number;
  cancelledSubs: number;
  suspendedOrPastDue: number;
  outstanding?: number;
  overdueInvoices?: number;
  collectedThisMonth?: number;
}

export interface SubscriptionsResponseData {
  subscriptions: SubscriptionItem[];
  kpis: SubscriptionKPIs;
}

export interface InvoiceDetail {
  subscription: SubscriptionItem & { gymName: string; gymCode: string };
  payments: SubscriptionPaymentItem[];
}

/** POST /subscriptions/renew */
export interface RenewPayload {
  gymId: string;
  planId: string;
  billingCycle?: BillingCycle;
  startDate?: string;
  renewalDate?: string;
  price?: number;
  notes?: string;
  /** Payment received together with the renewal (optional) */
  payment?: RecordPaymentPayload;
}

/** POST /subscriptions/upgrade */
export interface UpgradePayload {
  gymId: string;
  planId: string;
  billingCycle: BillingCycle;
  payment?: RecordPaymentPayload;
}

export interface UpgradeResult {
  subscriptionId: string;
  invoiceNo: string | null;
  quote: UpgradePreview;
  payment: SubscriptionPaymentItem | null;
  paymentWarning: string | null;
}

export interface SubscriptionListParams {
  search?: string;
  planId?: string;
  status?: string;
  payment?: string;
}

export interface ExpireSubscriptionsResult {
  processedCount: number;
  pastDueCount: number;
  expiredCount: number;
  suspendedGymCount: number;
  suspendedGymIds: string[];
  changes: { id: string; gymId: string; gymName: string; from: string; to: string; reason: string }[];
}

// Aliases for backend parity
export type GymSubscriptionResponseDTO = SubscriptionItem;
export type SubscriptionKPIsDTO = SubscriptionKPIs;
export type ExpireSubscriptionsResultDTO = ExpireSubscriptionsResult;
