import apiClient from '@/lib/api/axiosClient';
import {
  UserItem,
  CreateUserPayload,
  UpdateUserPayload,
  UserFilterParams,
  UserTypeCategory,
} from '@/types/user';

export type { UserItem, CreateUserPayload, UpdateUserPayload, UserFilterParams, UserTypeCategory };

import { ApiResponse } from '@/types/api';

export type UserRoleCounts = Record<'ALL' | 'SUPER_ADMIN' | 'GYM_ADMIN' | 'RECEPTIONIST' | 'TRAINER' | 'UNASSIGNED', number>;

export interface UserListResponse {
  status: boolean;
  message: string;
  data: UserItem[];
  counts: UserRoleCounts;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export const usersApi = {
  /** Server-side paginated list. Rows are per gym membership for gym users. */
  getAll: async (params?: UserFilterParams & { page?: number; limit?: number }, signal?: AbortSignal) => {
    const response = await apiClient.get<UserListResponse>('/api/v1/superadmin/users', { params, signal });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await apiClient.get<ApiResponse<UserItem>>(`/api/v1/superadmin/users/${id}`);
    return response.data;
  },

  create: async (payload: CreateUserPayload) => {
    const response = await apiClient.post<ApiResponse<UserItem>>('/api/v1/superadmin/users', payload);
    return response.data;
  },

  update: async (id: string, payload: UpdateUserPayload & { userType: UserTypeCategory }) => {
    const response = await apiClient.put<ApiResponse<UserItem>>(`/api/v1/superadmin/users/${id}`, payload);
    return response.data;
  },

  toggleStatus: async (id: string, userType: UserTypeCategory) => {
    const response = await apiClient.patch<ApiResponse<UserItem>>(`/api/v1/superadmin/users/${id}`, {
      userType,
    });
    return response.data;
  },

  /** For gym users, pass the row's gymId to remove them from that gym only. */
  delete: async (id: string, userType: UserTypeCategory, gymId?: string | null) => {
    const response = await apiClient.delete<ApiResponse<{ id: string }>>(`/api/v1/superadmin/users/${id}`, {
      params: { userType, ...(gymId ? { gymId } : {}) },
    });
    return response.data;
  },
};
