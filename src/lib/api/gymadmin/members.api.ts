import { apiClient } from '@/lib/api/axiosClient';
import { ApiResponse } from '@/types/api';
import { GymMember } from '@/types/gymAdmin';
import type { CheckInMonth, MemberAction, CollectPayload, CreateMemberPayload, MemberList, MemberListQuery, MemberProfile, RenewPayload, UpdateMemberPayload } from '@/types/memberships';

export const membersApi = {
  checkIns: async (id: string, month: string) => (await apiClient.get<ApiResponse<CheckInMonth>>(`/api/v1/gymadmin/members/${id}/checkins`, { params: { month } })).data,
  /** Everything the member page needs. */
  getProfile: async (id: string) => (await apiClient.get<ApiResponse<MemberProfile>>(`/api/v1/gymadmin/members/${id}/profile`)).data,

  renew: async (id: string, data: RenewPayload) =>
    (await apiClient.post<ApiResponse<{ id: string; plan: string; startDate: string; endDate: string; due: number }>>(`/api/v1/gymadmin/members/${id}/renew`, data)).data,

  collect: async (id: string, subId: string, data: CollectPayload) =>
    (await apiClient.post<ApiResponse<{ id: string; invoiceNumber: string; amount: number; balance: number }>>(`/api/v1/gymadmin/members/${id}/subscriptions/${subId}/payments`, data)).data,

  cancelPeriod: async (id: string, subId: string) =>
    (await apiClient.patch<ApiResponse<{ id: string; plan: string }>>(`/api/v1/gymadmin/members/${id}/subscriptions/${subId}`, { action: 'CANCEL' })).data,

  /** Any non-money action on the member page (check-in, freeze, notes …). */
  act: async (id: string, data: MemberAction) => (await apiClient.post<ApiResponse<unknown>>(`/api/v1/gymadmin/members/${id}/actions`, data)).data,

  /** Paged, filtered list with per-state counts (Members page). */
  listMembers: async (q: MemberListQuery) => (await apiClient.get<ApiResponse<MemberList>>('/api/v1/gymadmin/members/list', { params: q })).data,

  createMember: async (data: CreateMemberPayload) =>
    (await apiClient.post<ApiResponse<{ id: string; memberCode: string; name: string; due: number }>>('/api/v1/gymadmin/members', data)).data,

  /** Profile fields only (plan changes go through renew). */
  updateMember: async (id: string | number, data: UpdateMemberPayload) =>
    (await apiClient.put<ApiResponse<{ id: string; name: string }>>(`/api/v1/gymadmin/members/${id}`, data)).data,

  deleteMember: async (id: string | number) => (await apiClient.delete<ApiResponse<{ id: string; name: string }>>(`/api/v1/gymadmin/members/${id}`)).data,

};

