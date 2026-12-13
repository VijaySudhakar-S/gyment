/**
 * Gym-admin membership plans and members (tenant schema).
 * Shared by API routes and UI. Money in rupees. Dates as ISO strings.
 */
import type { PagedList } from './team';

/* ── Membership plans ── */

export interface MembershipPlanItem {
  id: string;
  name: string;
  description: string | null;
  durationMonths: number;
  price: number;
  /** One-time joining fee charged on a member's first plan */
  admissionFee: number;
  features: string[];
  isActive: boolean;
  /** Members whose current period on this plan hasn't ended */
  activeMembers: number;
  /** Ever used by a subscription (then it can only be disabled, not deleted) */
  inUse: boolean;
  createdAt: string;
}

export interface PlanCounts {
  all: number;
  active: number;
  disabled: number;
}

export type PlanList = PagedList<MembershipPlanItem, PlanCounts>;

export interface PlanListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: 'all' | 'active' | 'disabled';
}

/** Light shape for plan pickers (add member, renew). Active plans only. */
export interface PlanOption {
  id: string;
  name: string;
  durationMonths: number;
  price: number;
  admissionFee: number;
}

export interface PlanPayload {
  name: string;
  description?: string | null;
  durationMonths: number;
  price: number;
  admissionFee?: number;
  features?: string[];
  isActive?: boolean;
}

/* ── Members ── */

export type MemberStateKey = 'active' | 'expiring' | 'expired' | 'no_plan' | 'inactive' | 'frozen';
export type GenderKey = 'MALE' | 'FEMALE' | 'OTHER';
export type MemberPayMethod = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER';

export interface MemberListItem {
  id: string;
  memberCode: string;
  name: string;
  phone: string;
  email: string | null;
  gender: GenderKey;
  /** Derived from status + current period */
  state: MemberStateKey;
  plan: { id: string; name: string } | null;
  startDate: string | null;
  endDate: string | null;
  /** Days until the current period ends (negative = expired that many days ago) */
  daysLeft: number | null;
  /** Unpaid balance on the current period */
  due: number;
  trainer: { id: string; name: string } | null;
  lastVisit: string | null;
  joinedDate: string;
}

export interface MemberCounts {
  all: number;
  active: number;
  expiring: number;
  expired: number;
  no_plan: number;
  inactive: number;
  withDues: number;
  noWorkout: number;
  /** active members not using the member app yet (plan: member app) */
  notOnApp?: number;
}

export type MemberList = PagedList<MemberListItem, MemberCounts>;

export interface MemberListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  state?: 'all' | MemberStateKey;
  planId?: string;
  /** trainer id, or 'none' for unassigned */
  trainerId?: string;
  dues?: 'all' | 'yes';
  /** 'none' = members with no active workout plan */
  workout?: 'all' | 'none';
  /** 'none' = not using the member app yet */
  app?: 'all' | 'none';
}

export interface CreateMemberPayload {
  name: string;
  phone: string;
  email?: string;
  gender?: GenderKey;
  dateOfBirth?: string; // YYYY-MM-DD
  address?: string;
  notes?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  trainerId?: string | null;
  joinDate?: string; // YYYY-MM-DD
  /* first plan */
  planId: string;
  startDate?: string; // YYYY-MM-DD
  discount?: number;
  /** Paid now (0 = nothing yet) */
  paidAmount: number;
  paymentMethod?: MemberPayMethod;
  paymentRef?: string;
}

/** Profile fields only — plan changes go through Renew on the member page. */
export interface UpdateMemberPayload {
  name?: string;
  phone?: string;
  email?: string | null;
  gender?: GenderKey;
  dateOfBirth?: string | null;
  address?: string | null;
  notes?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  trainerId?: string | null;
  joinDate?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

/** What the Edit modal needs (both the list row and the detail page can provide it). */
export interface MemberEditable {
  id: string | number;
  name: string;
  phone: string;
  email?: string | null;
  gender?: GenderKey | 'Male' | 'Female' | 'Other';
  dateOfBirth?: string | null;
  address?: string | null;
  notes?: string | null;
  trainerId?: string | number | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
}

/* ── Member profile page ── */

export type PeriodStatusKey = 'current' | 'upcoming' | 'ended' | 'cancelled';

export interface MemberPaymentItem {
  id: string;
  invoiceNumber: string;
  amount: number;
  method: MemberPayMethod;
  reference: string | null;
  paidAt: string;
  note: string | null;
  periodId: string | null;
  planName: string | null;
}

export interface MemberPeriod {
  id: string;
  plan: { id: string; name: string; durationMonths: number };
  startDate: string;
  endDate: string;
  status: PeriodStatusKey;
  total: number;
  discount: number;
  paid: number;
  balance: number;
  /** Days until end (current/upcoming) */
  daysLeft: number | null;
  totalDays: number;
  payments: MemberPaymentItem[];
  /** Cancel is only allowed while nothing has been paid on it */
  canCancel: boolean;
}

export interface MemberMeasurement {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number | null;
  bodyFat: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipsCm: number | null;
  armsCm: number | null;
  note: string | null;
}

export interface MemberActivityItem {
  id: string;
  type: string;
  text: string;
  actor: string | null;
  at: string;
}

export interface MemberProfile {
  gymName: string;
  /** Signed personal QR payload for front-desk scanning */
  qrToken: string;
  goal: string | null;
  medicalNotes: string | null;
  /** Running or next scheduled freeze */
  freeze: { startDate: string; endDate: string; days: number; reason: string | null; active: boolean } | null;
  /** Time of today's check-in, if any */
  checkedInToday: string | null;
  /** Why the member can't check in today (null = can) */
  checkInBlock: string | null;
  stats: { streak: number; perWeek: number };
  /** What switching plans today would do to the running period */
  switchPreview: { usedDays: number; totalDays: number; usedValue: number; credit: number; closeTotal: number; closeBalance: number } | null;
  notesLog: { id: string; body: string; author: string | null; createdAt: string }[];
  measurements: MemberMeasurement[];
  activity: MemberActivityItem[];
  id: string;
  memberCode: string;
  name: string;
  phone: string;
  email: string | null;
  gender: GenderKey;
  dateOfBirth: string | null;
  age: number | null;
  address: string | null;
  notes: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  joinedDate: string;
  status: 'ACTIVE' | 'INACTIVE' | 'FROZEN' | 'EXPIRED';
  state: MemberStateKey;
  trainer: { id: string; name: string } | null;
  hasAppPin: boolean;
  current: MemberPeriod | null;
  upcoming: MemberPeriod | null;
  periods: MemberPeriod[];
  payments: MemberPaymentItem[];
  dues: number;
  totalPaid: number;
  visits: { total: number; thisMonth: number; last: string | null; recent: { id: string; checkIn: string; method: 'MANUAL' | 'QR_CODE' }[]; /** India dates (YYYY-MM-DD) with a check-in, last 6 weeks */ days: string[] };
  /** Suggested start for a renewal: day after the latest period, or today */
  nextStartDate: string;
}

export interface RenewPayload {
  planId: string;
  startDate?: string; // YYYY-MM-DD
  discount?: number;
  paidAmount: number;
  paymentMethod?: MemberPayMethod;
  paymentRef?: string;
}

export interface CollectPayload {
  amount: number;
  paymentMethod: MemberPayMethod;
  paymentRef?: string;
  note?: string;
}

export interface FreezePayload {
  startDate: string;
  endDate: string;
  reason?: string;
}

export interface ChangePlanPayload {
  planId: string;
  discount?: number;
  paidAmount: number;
  paymentMethod?: MemberPayMethod;
  paymentRef?: string;
}

export interface HealthPayload {
  goal?: string;
  medicalNotes?: string;
  emergencyName?: string;
  emergencyPhone?: string;
}

export interface MeasurementPayload {
  date?: string;
  weightKg?: number | string | null;
  bodyFat?: number | string | null;
  chestCm?: number | string | null;
  waistCm?: number | string | null;
  hipsCm?: number | string | null;
  armsCm?: number | string | null;
  note?: string;
}

export type MemberAction =
  | { action: 'checkin' | 'remove_checkin'; day?: string }
  | ({ action: 'freeze' } & FreezePayload)
  | { action: 'end_freeze' }
  | { action: 'add_days'; days: number; reason: string }
  | ({ action: 'change_plan' } & ChangePlanPayload)
  | { action: 'set_trainer'; trainerId: string | null }
  | ({ action: 'health' } & HealthPayload)
  | { action: 'add_note'; body: string }
  | { action: 'delete_note'; noteId: string }
  | ({ action: 'add_measurement' } & MeasurementPayload)
  | { action: 'delete_measurement'; measurementId: string };

/* ── Member check-in log (month calendar) ── */

export interface CheckInLogDay {
  day: string; // YYYY-MM-DD (India)
  at: string; // ISO time of the first check-in that day
  method: 'MANUAL' | 'QR_CODE';
}

export interface CheckInMonth {
  month: string; // YYYY-MM
  label: string; // "December 2026"
  /** earliest month with a check-in or the join month (YYYY-MM) — the calendar can't go before it */
  firstMonth: string;
  days: CheckInLogDay[];
  summary: {
    daysCame: number;
    /** days of this month so far (or the whole month for past months) */
    daysSoFar: number;
    qr: number;
    frontDesk: number;
    longestStreak: number;
    /** e.g. "Mornings · around 7 am" */
    usualTime: string | null;
    busiestDay: string | null; // "Monday"
  };
  /** last 6 months ending with this month, oldest first */
  trend: { month: string; label: string; days: number }[];
}
