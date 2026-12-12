import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { GymLoginResponseData } from '@/types/auth';
import type { MyGym } from '@/types/gymSwitch';

const URL = '/api/v1/gymadmin/my-gyms';

export const myGymsApi = {
  list: async () => (await apiClient.get<ApiResponse<MyGym[]>>(URL)).data,
  switchTo: async (gymId: string) => (await apiClient.post<ApiResponse<GymLoginResponseData>>(URL, { gymId })).data,
};
