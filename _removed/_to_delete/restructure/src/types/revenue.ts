export interface MonthlyTrendItem {
  month: string;
  revenue: number;
  newSubscriptions: number;
  cancelledSubscriptions: number;
}

export interface PlanRevenueItem {
  planId: string;
  planName: string;
  price: number;
  activeGymsCount: number;
  monthlyRevenue: number;
}

export interface RevenueMetricsDTO {
  monthlyRecurringRevenue: number;
  totalSubscriptionRevenue: number;
  averageRevenuePerGym: number;
  activePayingGyms: number;
  newPaidSubscriptions30Days: number;
  cancelledSubscriptions30Days: number;
  /** Payments received this calendar month */
  collectedThisMonth?: number;
  /** Unpaid balances on open invoices */
  outstanding?: number;
  monthlyTrends: MonthlyTrendItem[];
  planBreakdown: PlanRevenueItem[];
}

export type MonthlyTrend = MonthlyTrendItem;
export type PlanRevenue = PlanRevenueItem;
export type RevenueStatsData = RevenueMetricsDTO;
