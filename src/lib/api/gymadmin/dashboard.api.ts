import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { GymDashboard } from '@/types/gymDashboard';

export const dashboardApi = {
  getDashboard: async () => (await apiClient.get<ApiResponse<GymDashboard>>('/api/v1/gymadmin/dashboard')).data,
};
