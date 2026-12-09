import { apiClient } from '@/lib/api/axiosClient';
import { ApiResponse } from '@/types/api';
import { GymMember } from '@/types/gymAdmin';
import type { MemberAction, CollectPayload, CreateMemberPayload, MemberList, MemberListQuery, MemberProfile, RenewPayload, UpdateMemberPayload } from '@/types/memberships';

export const membersApi = {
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

  getMembers: async (params?: {
    status?: string;
    search?: string;
    trainer?: string;
    plan?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<GymMember[]>> => {
    const res = await apiClient.get<ApiResponse<GymMember[]>>('/api/v1/gymadmin/members', {
      params,
    });
    return res.data;
  },

  getMemberById: async (id: string | number): Promise<ApiResponse<GymMember>> => {
    const res = await apiClient.get<ApiResponse<GymMember>>(`/api/v1/gymadmin/members/${id}`);
    return res.data;
  },

  createMember: async (data: CreateMemberPayload) =>
    (await apiClient.post<ApiResponse<{ id: string; memberCode: string; name: string; due: number }>>('/api/v1/gymadmin/members', data)).data,

  /** Profile fields only (plan changes go through renew). */
  updateMember: async (id: string | number, data: UpdateMemberPayload) =>
    (await apiClient.put<ApiResponse<{ id: string; name: string }>>(`/api/v1/gymadmin/members/${id}`, data)).data,

  deleteMember: async (id: string | number) => (await apiClient.delete<ApiResponse<{ id: string; name: string }>>(`/api/v1/gymadmin/members/${id}`)).data,

  quickRenewMember: async (
    id: string | number,
    data?: {
      planId?: string | number;
      startDate?: string;
      endDate?: string;
      amount?: number;
      paidAmount?: number;
      paymentStatus?: 'Paid' | 'Pending';
      paymentMethod?: string;
    }
  ): Promise<ApiResponse<GymMember>> => {
    const res = await apiClient.post<ApiResponse<GymMember>>(
      `/api/v1/gymadmin/members/${id}/renew`,
      data || {}
    );
    return res.data;
  },

  updateSubscriptionPayment: async (
    memberId: string | number,
    subId: string,
    data: {
      amount?: number;
      paidAmount?: number;
      totalAmount?: number;
      planId?: string | number;
      startDate?: string;
      endDate?: string;
      paymentStatus?: 'Paid' | 'Pending';
      paymentMethod?: string;
      notes?: string;
    }
  ): Promise<ApiResponse<any>> => {
    const res = await apiClient.put<ApiResponse<any>>(
      `/api/v1/gymadmin/members/${memberId}/subscriptions/${subId}`,
      data
    );
    return res.data;
  },

  deleteSubscription: async (
    memberId: string | number,
    subId: string
  ): Promise<ApiResponse<null>> => {
    const res = await apiClient.delete<ApiResponse<null>>(
      `/api/v1/gymadmin/members/${memberId}/subscriptions/${subId}`
    );
    return res.data;
  },
};

