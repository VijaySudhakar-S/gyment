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

export type OverviewRange = '7d' | 'month' | 'last_month' | '90d';

export interface CollectItem {
  key: string;
  kind: 'owes' | 'renews' | 'lapsed';
  memberId: string;
  memberName: string;
  phone: string;
  plan: string;
  amount: number;
  /** owes: plan end; renews: end date; lapsed: ended on */
  date: string;
  /** For "owes": the period to collect against */
  due?: DueRow;
}

export interface PaymentsOverview {
  now: {
    today: number;
    todayCount: number;
    month: number;
    lastMonthSoFar: number;
    dues: number;
    duesMembers: number;
    next30: number;
    next30Count: number;
  };
  collect: CollectItem[];
  received: {
    label: string;
    previousLabel: string;
    total: number;
    count: number;
    previous: number;
    /** Plans sold in the period: total billed and how much of it is still unpaid */
    billed: number;
    unpaid: number;
    trend: { label: string; amount: number; previous: number }[];
    byPlan: { label: string; value: number }[];
    byMethod: { label: string; value: number }[];
    /** First payment from a member who joined in the period vs everyone else */
    newVsRenewal: { label: string; value: number }[];
  };
}
