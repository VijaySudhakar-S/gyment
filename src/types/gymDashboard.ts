import type { BasicAnalytics } from './analyticsGym';

export interface GymDashboard {
  /** false = money parts hidden (plan has no payments, or front desk not allowed) */
  money: boolean;
  today: {
    collected: number;
    payments: number;
    byMethod: { CASH: number; UPI: number; CARD: number; BANK_TRANSFER: number };
    checkins: number;
    yesterday: number;
    busiestHour: string | null;
    recent: { id: string; memberId: string; name: string; at: string; method: 'QR_CODE' | 'MANUAL' }[];
  };
  month: { collected: number; lastMonthSoFar: number; newMembers: number; label: string };
  /** Owner only: this month's money in, out and profit */
  profit: { moneyIn: number; moneyOut: number; profit: number } | null;
  /** Enquiries to follow up today (or overdue) */
  followUps: number;
  members: { active: number; endingSoon: number; total: number };
  dues: { amount: number; members: number };
  week: { date: string; label: string; count: number }[];
  attention: BasicAnalytics['attention'];
}
