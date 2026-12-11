import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { TeamList, TeamListQuery, AccountCheck, AccountStatus, CreateStaffPayload, ResetPasswordPayload, StaffList, StaffListQuery, StaffMember, UpdateStaffPayload } from '@/types/team';

const BASE = '/api/v1/gymadmin/staff';

export const staffApi = {
  setCoach: async (id: string, on: boolean) => (await apiClient.post<ApiResponse<{ on: boolean; unassignedMembers: number }>>(`${BASE}/${id}/coach`, { on })).data,
  listTeam: async (q: TeamListQuery) => (await apiClient.get<ApiResponse<TeamList>>('/api/v1/gymadmin/team', { params: q })).data,
  listStaff: async (q: StaffListQuery) => (await apiClient.get<ApiResponse<StaffList>>(BASE, { params: q })).data,

  createStaff: async (data: CreateStaffPayload) => (await apiClient.post<ApiResponse<StaffMember>>(BASE, data)).data,

  updateStaff: async (id: string, data: UpdateStaffPayload) => (await apiClient.patch<ApiResponse<StaffMember>>(`${BASE}/${id}`, data)).data,

  setStaffStatus: async (id: string, status: AccountStatus) => (await apiClient.patch<ApiResponse<StaffMember>>(`${BASE}/${id}`, { status })).data,

  removeStaff: async (id: string) => (await apiClient.delete<ApiResponse<{ id: string; name: string }>>(`${BASE}/${id}`)).data,

  resetStaffPassword: async (id: string, data: ResetPasswordPayload) => (await apiClient.post<ApiResponse<{ id: string }>>(`${BASE}/${id}/password`, data)).data,

  checkAccount: async (params: { email?: string; phone?: string }) => (await apiClient.get<ApiResponse<AccountCheck>>(`${BASE}/check-user`, { params })).data,
};
