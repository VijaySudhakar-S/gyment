import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { GymSubscriptionResponse } from '@/types/gymAdmin';

export const subscriptionApi = {
  getSubscriptionInfo: async () => (await apiClient.get<ApiResponse<GymSubscriptionResponse>>('/api/v1/gymadmin/subscription')).data,
};
