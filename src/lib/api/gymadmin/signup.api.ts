import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { GymLoginResponseData } from '@/types/auth';
import type { PublicSignupInfo, SignupEmailCheck, SignupRequest } from '@/types/signup';

export type SignupResponse = GymLoginResponseData & { trialEndsOn: string; trialDays: number; addedToExistingAccount: boolean };

const URL = '/api/v1/gym/auth/signup';

export const signupApi = {
  info: async () => (await apiClient.get<ApiResponse<PublicSignupInfo>>(URL)).data,
  checkEmail: async (email: string) => (await apiClient.post<ApiResponse<SignupEmailCheck>>(URL, { check: 'email', email })).data,
  create: async (body: SignupRequest) => (await apiClient.post<ApiResponse<SignupResponse>>(URL, body)).data,
};
