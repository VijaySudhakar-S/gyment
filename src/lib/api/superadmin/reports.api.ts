import apiClient from '@/lib/api/axiosClient';

import type { ExportResponseData, ExportType } from '@/types/report';
import { ApiResponse } from '@/types/api';

export type { ExportResponseData, ExportType };

import type { GymAnalytics, RangeParams } from '@/types/analytics';

export const reportsApi = {
  /** Gym growth, churn, trials and renewals for a period, compared with the previous period. */
  gyms: async (params: RangeParams) => {
    const response = await apiClient.get<ApiResponse<GymAnalytics>>('/api/v1/superadmin/reports/gyms', { params });
    return response.data;
  },

  exportData: async (type: ExportType) => {
    const response = await apiClient.post<ApiResponse<ExportResponseData>>('/api/v1/superadmin/reports', { type });
    return response.data;
  },
};
