import apiClient from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { RangeParams, RevenueAnalytics } from '@/types/analytics';

export const revenueApi = {
  /** Revenue for a period, compared with the previous period, plus a 30-day projection. */
  analytics: async (params: RangeParams) => {
    const response = await apiClient.get<ApiResponse<RevenueAnalytics>>('/api/v1/superadmin/revenue/analytics', { params });
    return response.data;
  },
};
