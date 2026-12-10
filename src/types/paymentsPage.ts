/** Gym-admin Payments page. */
import type { MemberPayMethod } from './memberships';
import type { PagedList } from './team';

export type PaymentRange = 'today' | 'yesterday' | 'week' | '7d' | 'month' | 'last_month' | '90d' | 'all' | 'custom';

export interface PaymentRow {
  id: string;
  invoiceNumber: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  phone: string;
  plan: string | null;
  amount: number;
  method: MemberPayMethod;
  reference: string | null;
  note: string | null;
  paidAt: string;
}

export interface PaymentTotals {
  /** Sum of the rows matching the current filters */
  amount: number;
  byMethod: Record<MemberPayMethod, number>;
}

export type PaymentList = PagedList<PaymentRow, PaymentTotals>;

export interface PaymentSummary {
  today: { amount: number; count: number; byMethod: Record<MemberPayMethod, number> };
  month: { amount: number; count: number; lastMonthSoFar: number };
  dues: { amount: number; members: number };
  /** This month, by method */
  methods: Record<MemberPayMethod, number>;
  /** Last 14 days, oldest first (India days) */
  days: { date: string; amount: number }[];
  /** 'mine' = only what this staff member collected (today) */
  scope?: 'all' | 'mine';
}

export interface DueRow {
  periodId: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  phone: string;
  plan: { id: string; name: string; durationMonths: number };
  startDate: string;
  endDate: string;
  total: number;
  paid: number;
  balance: number;
  /** Plan already ended with money still owed */
  overdue: boolean;
}

/** Dues tab — counts.all = periods with money owed (matching the search). */
export type DueList = PagedList<DueRow, { all: number }>;

