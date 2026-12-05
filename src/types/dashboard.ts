import type { GymData } from './gym';

export interface PlanDistributionItem {
  name: string;
  value: number;
}

/**
 * GET /api/v1/superadmin/dashboard
 * Only what the dashboard needs that the Revenue / Reports analytics don't already return.
 */
export interface DashboardOverviewDTO {
  recentGyms: GymData[];
  subscriptionDistribution: PlanDistributionItem[];
  revenueTrends: { labels: string[]; data: number[] };
}

export type DashboardOverviewData = DashboardOverviewDTO;
