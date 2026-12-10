import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { GymBillingStatus } from '@/types/billing';

export type { GymBillingStatus };


export const billingApi = {
  getStatus: async () => (await apiClient.get<ApiResponse<GymBillingStatus>>('/api/v1/gymadmin/billing')).data,
};
