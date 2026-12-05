import apiClient from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { DashboardOverviewData, PlanDistributionItem } from '@/types/dashboard';

export type { DashboardOverviewData, PlanDistributionItem };

export const dashboardApi = {
  getOverview: async () => {
    const response = await apiClient.get<ApiResponse<DashboardOverviewData>>('/api/v1/superadmin/dashboard');
    return response.data;
  },
};
