import apiClient from '@/lib/api/axiosClient';

import type { AdminProfile, BusinessDetails, ChangePasswordPayload, SettingsData, SignupSettingsPayload, UpdateProfilePayload } from '@/types/settings';
import type { BillingSettings } from '@/types/subscription';
import { ApiResponse } from '@/types/api';

export type { AdminProfile, BusinessDetails, ChangePasswordPayload, SettingsData, UpdateProfilePayload };
/** @deprecated use SettingsData */
export type PlatformSettingsData = SettingsData;

const URL = '/api/v1/superadmin/settings';

export const settingsApi = {
  get: async () => (await apiClient.get<ApiResponse<SettingsData>>(URL)).data,
  updateProfile: async (payload: UpdateProfilePayload) => (await apiClient.put<ApiResponse<SettingsData>>(URL, { section: 'profile', payload })).data,
  changePassword: async (payload: ChangePasswordPayload) => (await apiClient.put<ApiResponse<void>>(URL, { section: 'password', payload })).data,
  updateBusiness: async (payload: BusinessDetails) => (await apiClient.put<ApiResponse<SettingsData>>(URL, { section: 'business', payload })).data,
  updateSignup: async (payload: SignupSettingsPayload) => (await apiClient.put<ApiResponse<SettingsData>>(URL, { section: 'signup', payload })).data,
  saveBilling: async (payload: BillingSettings) => (await apiClient.put<ApiResponse<BillingSettings>>('/api/v1/superadmin/billing/settings', payload)).data,
};
