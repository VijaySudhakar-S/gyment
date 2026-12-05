import apiClient from '@/lib/api/axiosClient';
import {
  CreateGymRequest,
  UpdateGymRequest,
  GymSubscriptionData,
  PrimaryAdminData,
  GymData,
  GymCreateResponse,
  GymStatusCounts,
  CheckAccountResult,
} from '@/types/gym';
import { ApiResponse } from '@/types/api';
import type { GymListParams, OwnerLogin } from '@/types/gym';
export type { GymListParams, OwnerLogin };


export type { CreateGymRequest, UpdateGymRequest, GymSubscriptionData, PrimaryAdminData, GymData, GymCreateResponse, GymStatusCounts, CheckAccountResult };

export const gymsApi = {
  getAll: async (params?: GymListParams) => {
    const response = await apiClient.get<ApiResponse<GymData[]> & { counts?: GymStatusCounts }>('/api/v1/superadmin/gyms', { params });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await apiClient.get<ApiResponse<GymData>>(`/api/v1/superadmin/gyms/${id}`);
    return response.data;
  },

  create: async (payload: CreateGymRequest) => {
    const response = await apiClient.post<ApiResponse<GymCreateResponse>>('/api/v1/superadmin/gyms', payload);
    return response.data;
  },

  update: async (id: string, payload: UpdateGymRequest) => {
    const response = await apiClient.put<ApiResponse<GymData>>(`/api/v1/superadmin/gyms/${id}`, payload);
    return response.data;
  },

  toggleStatus: async (id: string, status?: string) => {
    const response = await apiClient.patch<ApiResponse<GymData>>(`/api/v1/superadmin/gyms/${id}`, { status });
    return response.data;
  },

  delete: async (id: string) => {
    const response = await apiClient.delete<ApiResponse<{ id: string }>>(`/api/v1/superadmin/gyms/${id}`);
    return response.data;
  },

  checkAccount: async (params: { email?: string; phone?: string }) => {
    const qs = new URLSearchParams();
    if (params.email) qs.set('email', params.email);
    if (params.phone) qs.set('phone', params.phone);
    const response = await apiClient.get<ApiResponse<CheckAccountResult>>(`/api/v1/superadmin/gyms/check-account?${qs.toString()}`);
    return response.data;
  },

  /** The gym's owner login (and every gym that shares it). */
  getOwnerLogin: async (gymId: string) => {
    const response = await apiClient.get<ApiResponse<OwnerLogin>>(`/api/v1/superadmin/gyms/${gymId}/owner-password`);
    return response.data;
  },

  /** Reset the owner's password: generate one (returned once) or set a specific one. */
  resetOwnerPassword: async (gymId: string, payload: { mode: 'generate' } | { mode: 'set'; password: string }) => {
    const response = await apiClient.post<ApiResponse<OwnerLogin & { password: string | null }>>(`/api/v1/superadmin/gyms/${gymId}/owner-password`, payload);
    return response.data;
  },
};

