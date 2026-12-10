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
};
