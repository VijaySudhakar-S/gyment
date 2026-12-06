import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { AccountData, BrandingData, GymProfileData, GymRules, SubscriptionInfo } from '@/types/gymSettings';

const B = '/api/v1/gymadmin/settings';
export const gymSettingsApi = {
  profile: async () => (await apiClient.get<ApiResponse<GymProfileData>>(`${B}/profile`)).data,
  saveProfile: async (d: GymProfileData) => (await apiClient.put<ApiResponse<GymProfileData>>(`${B}/profile`, d)).data,
  branding: async () => (await apiClient.get<ApiResponse<BrandingData>>(`${B}/branding`)).data,
  saveBranding: async (d: BrandingData) => (await apiClient.put<ApiResponse<BrandingData>>(`${B}/branding`, d)).data,
  account: async () => (await apiClient.get<ApiResponse<AccountData>>(`${B}/account`)).data,
  saveAccount: async (d: Pick<AccountData, 'name' | 'email' | 'phone'>) => (await apiClient.put<ApiResponse<AccountData>>(`${B}/account`, d)).data,
  changePassword: async (d: { currentPassword: string; newPassword: string; confirmPassword: string }) => (await apiClient.post<ApiResponse<{ ok: boolean }>>(`${B}/password`, d)).data,
  rules: async () => (await apiClient.get<ApiResponse<GymRules>>(`${B}/membership`)).data,
  saveRules: async (d: GymRules) => (await apiClient.put<ApiResponse<GymRules>>(`${B}/membership`, d)).data,
  subscription: async () => (await apiClient.get<ApiResponse<SubscriptionInfo>>(`${B}/subscription`)).data,
};
