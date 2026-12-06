import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { CreateMembershipPlanDto, GymMembershipPlan } from '@/types/gymAdmin';
import type { MembershipPlanItem, PlanList, PlanListQuery, PlanOption, PlanPayload } from '@/types/memberships';

const BASE = '/api/v1/gymadmin/membership-plans';

export const membershipPlansApi = {
  /** Paged list for the plans page. */
  listPlans: async (q: PlanListQuery) => (await apiClient.get<ApiResponse<PlanList>>(BASE, { params: { ...q, page: q.page ?? 1 } })).data,

  /** Active plans for pickers (add member, renew). */
  planOptions: async () => (await apiClient.get<ApiResponse<PlanOption[]>>(BASE, { params: { view: 'options' } })).data,

  createPlan: async (data: PlanPayload) => (await apiClient.post<ApiResponse<MembershipPlanItem>>(BASE, data)).data,

  updatePlan: async (id: string, data: Partial<PlanPayload>) => (await apiClient.put<ApiResponse<MembershipPlanItem>>(`${BASE}/${id}`, data)).data,

  setPlanActive: async (id: string, isActive: boolean) => (await apiClient.patch<ApiResponse<MembershipPlanItem>>(`${BASE}/${id}/status`, { isActive })).data,

  deletePlan: async (id: string) => (await apiClient.delete<ApiResponse<{ id: string; name: string }>>(`${BASE}/${id}`)).data,

  /* ── Legacy (members detail / payments screens) ── */
  getMembershipPlans: async (params?: { status?: 'Active' | 'Disabled' }): Promise<ApiResponse<GymMembershipPlan[]>> =>
    (await apiClient.get<ApiResponse<GymMembershipPlan[]>>(BASE, { params })).data,
  /** @deprecated use createPlan */
  createMembershipPlan: async (data: CreateMembershipPlanDto) =>
    (await apiClient.post<ApiResponse<MembershipPlanItem>>(BASE, { name: data.name, price: data.price, durationMonths: Math.max(1, Math.round((data.durationDays || 30) / 30)), description: data.desc, features: data.features, isActive: data.status !== 'Disabled' })).data,
};
