/** Dealer (partner) program: types shared by the API, the dealer app and super admin. */

export type DealerStatusT = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
export type CommissionStatusT = 'PENDING' | 'READY' | 'PAID' | 'REVERSED';
export type DealerLeadStatusT = 'VISITED' | 'FOLLOW_UP' | 'SIGNED_UP' | 'NOT_INTERESTED';
export type DealerLevelKey = 'starter' | 'silver' | 'gold';

/** Program rules (super admin → Dealers → Settings). */
export interface DealerSettings {
  enabled: boolean;
  rate1: number;
  rate2: number;
  rate3: number;
  tier2Gyms: number;
  tier3Gyms: number;
  bonus: number;
  holdDays: number;
  minPayout: number;
  /** 0 = for as long as the gym pays */
  months: number;
  demoGymId: string | null;
}

export interface DealerLevel {
  key: DealerLevelKey;
  label: string;
  rate: number;
  /** paying gyms needed for the next level (null at the top) */
  nextAt: number | null;
  nextLabel: string | null;
  nextRate: number | null;
}

export interface DealerSession {
  token: string;
  refreshToken: string;
  dealer: { id: string; name: string; code: string };
}

export interface DealerApplyRequest {
  name: string;
  phone: string;
  email?: string;
  city: string;
  area?: string;
  about?: string;
  pin: string;
  confirmPin: string;
  /** must be true: accepted /partner/terms */
  acceptTerms?: boolean;
  /** honeypot */
  website?: string;
}

export type DealerGymState = 'trial' | 'active' | 'due' | 'expired' | 'suspended';

export interface DealerGymRow {
  gymId: string;
  name: string;
  city: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  state: DealerGymState;
  planName: string | null;
  /** trial or plan end */
  endsOn: string | null;
  linkedAt: string;
  earned: number;
  paying: boolean;
}

export interface DealerHome {
  name: string;
  code: string;
  link: string;
  level: DealerLevel;
  payingGyms: number;
  totals: { pending: number; ready: number; paid: number; thisMonth: number };
  minPayout: number;
  holdDays: number;
  bonus: number;
  counts: { gyms: number; trial: number; active: number; due: number };
  /** trials ending in ≤ 3 days: worth a call */
  attention: DealerGymRow[];
  recent: DealerCommissionRow[];
  hasUpi: boolean;
  demo: boolean;
}

export interface DealerCommissionRow {
  id: string;
  gymName: string;
  kind: 'COMMISSION' | 'BONUS';
  baseAmount: number;
  rate: number | null;
  amount: number;
  status: CommissionStatusT;
  readyOn: string;
  createdAt: string;
}

export interface DealerPayoutRow {
  id: string;
  amount: number;
  tds: number;
  net: number;
  method: string;
  reference: string;
  paidAt: string;
  count: number;
}

export interface DealerProfile {
  name: string;
  phone: string;
  email: string | null;
  city: string;
  area: string | null;
  upiId: string | null;
  pan: string | null;
  code: string;
  joinedOn: string;
}

export interface DealerLeadRow {
  id: string;
  gymName: string;
  ownerName: string | null;
  phone: string | null;
  area: string | null;
  status: DealerLeadStatusT;
  note: string | null;
  followUpOn: string | null;
  updatedAt: string;
}

/* ───────── super admin ───────── */

export interface AdminDealerRow {
  id: string;
  code: string;
  name: string;
  phone: string;
  city: string;
  status: DealerStatusT;
  gyms: number;
  payingGyms: number;
  level: string;
  earned: number;
  ready: number;
  createdAt: string;
}

export interface AdminDealerDetail extends AdminDealerRow {
  email: string | null;
  area: string | null;
  about: string | null;
  upiId: string | null;
  pan: string | null;
  rejectReason: string | null;
  termsAcceptedAt: string | null;
  termsVersion: string | null;
  approvedAt: string | null;
  lastSeenAt: string | null;
  gymsList: DealerGymRow[];
  commissions: DealerCommissionRow[];
  payouts: DealerPayoutRow[];
  totals: { pending: number; ready: number; paid: number };
}

export interface PayoutDue {
  dealerId: string;
  name: string;
  phone: string;
  code: string;
  upiId: string | null;
  pan: string | null;
  amount: number;
  count: number;
  /** paid to this dealer so far this financial year (for TDS) */
  paidThisYear: number;
}

export interface DealerPayoutSlip {
  id: string;
  slipNo: string;
  paidAt: string;
  method: string;
  reference: string;
  upiId: string | null;
  amount: number;
  tds: number;
  net: number;
  note: string | null;
  partner: { name: string; code: string; phone: string; pan: string | null; city: string };
  company: { name: string; email: string | null; phone: string | null };
  lines: { gymName: string; what: string; date: string; base: number; amount: number }[];
}

export interface DealerPartnerReport {
  months: { month: string; partner: number; direct: number }[];
  revenue: { partner: number; direct: number };
  gyms: { partner: number; direct: number };
  commission: number;
  top: { id: string; name: string; code: string; city: string; gyms: number; revenue: number; commission: number }[];
}
