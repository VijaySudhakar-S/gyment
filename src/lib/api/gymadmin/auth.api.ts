import { apiClient } from '@/lib/api/axiosClient';
import { GymLoginRequest, GymLoginResponseData, GymSelectionResponseData } from '@/types/auth';

export interface GymLoginResult {
  requiresGymSelection: false;
  data: GymLoginResponseData;
}

export interface GymSelectionResult {
  requiresGymSelection: true;
  data: GymSelectionResponseData;
}

export type GymAuthResult = GymLoginResult | GymSelectionResult;

export const loginGymUser = async (credentials: GymLoginRequest): Promise<GymAuthResult> => {
  const response = await apiClient.post<{
    status: boolean;
    requiresGymSelection: boolean;
    message: string;
    data: GymLoginResponseData | GymSelectionResponseData;
  }>('/api/v1/gym/auth/login', credentials);

  if (!response.data.status || !response.data.data) {
    throw new Error(response.data.message || 'Login failed');
  }

  if (response.data.requiresGymSelection) {
    return {
      requiresGymSelection: true,
      data: response.data.data as GymSelectionResponseData,
    };
  }

  return {
    requiresGymSelection: false,
    data: response.data.data as GymLoginResponseData,
  };
};
