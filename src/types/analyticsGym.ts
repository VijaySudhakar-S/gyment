/** Gym-admin Analytics page. Sections are filled only when the gym's plan includes that level. */
import type { AnalyticsLevel } from '@/constants/planFeatures';

export type AnalyticsRange = '7d' | '28d' | 'month' | 'last_month' | '3m' | 'custom';

export interface Kpi {
  value: number;
  /** Same figure for the compare period (Advanced only) */
  previous?: number;
}

export interface AttentionPerson {
  id: string;
  name: string;
  phone: string;
  plan: string;
  /** Plan start / end (ISO) */
  startDate: string | null;
  endDate: string | null;
  /** Owe money: amount due */
  amount?: number;
  /** Not coming: last check-in (ISO) */
  lastVisit?: string | null;
}

export interface BasicAnalytics {
  kpis: { activeMembers: Kpi; newJoins: Kpi; collected: Kpi; checkins: Kpi; avgPerDay: Kpi; dues: Kpi };
  monthly: { label: string; amount: number }[];
  /** Things to act on now (top 5 each, with totals) */
  attention: {
    reminderDays: number;
    awayDays: number;
    endingSoon: { total: number; people: AttentionPerson[] };
    owes: { total: number; amount: number; people: AttentionPerson[] };
    away: { total: number; people: AttentionPerson[] };
  };
}

export interface LapsedMember {
  id: string;
  name: string;
  phone: string;
  plan: string;
  endedOn: string;
}

export interface StandardAnalytics {
  money: { total: number; previous: number; previousLabel: string; byPlan: { label: string; value: number }[]; byMethod: { label: string; value: number }[] };
  renewals: { ended: number; renewed: number; rate: number | null; lapsed: LapsedMember[] };
  attendance: { heatmap: number[][]; avgVisitsPerMember: number; busiest: string | null };
  upcoming: { count: number; expected: number };
}

export interface AtRiskMember {
  id: string;
  name: string;
  phone: string;
  plan: string;
  before: number;
  recent: number;
  lastVisit: string | null;
}

export interface CohortRow {
  label: string;
  joined: number;
  /** Of them, how many have a running plan today */
  activeNow: number;
  /** % still on a plan after 1, 3, 6 months (null = not reached yet) */
  m1: number | null;
  m3: number | null;
  m6: number | null;
}

export interface TrainerRow {
  id: string;
  name: string;
  members: number;
  visitsPerMember: number;
  renewalRate: number | null;
}

export interface AdvancedAnalytics {
  atRisk: AtRiskMember[];
  cohorts: CohortRow[];
  value: { avgPaid: number; avgMonths: number; payingMembers: number };
  trainers: TrainerRow[];
}

export interface GymAnalytics {
  level: AnalyticsLevel;
  range: { from: string; to: string; label: string; compareLabel: string };
  basic: BasicAnalytics;
  standard: StandardAnalytics | null;
  advanced: AdvancedAnalytics | null;
}
