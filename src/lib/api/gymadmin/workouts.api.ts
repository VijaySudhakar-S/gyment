import { apiClient } from '@/lib/api/axiosClient';
import type { MemberAppInvite, MemberAppStatus } from '@/types/memberApp';
import { ApiResponse } from '@/types/api';

export interface WorkoutExercise {
  day: string;
  name: string;
  sets: number | null;
  reps: string;
  weight: string;
  restSec: number | null;
  notes: string;
}

export interface WorkoutPlanItem {
  id: string;
  memberId: string;
  trainerId: string | null;
  title: string;
  notes: string | null;
  exercises: WorkoutExercise[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  trainer?: { id: string; name: string } | null;
}

export type WorkoutPayload = Pick<WorkoutPlanItem, 'title' | 'notes' | 'exercises' | 'isActive'>;

export const workoutsApi = {
  list: async (memberId: string) =>
    (await apiClient.get<ApiResponse<WorkoutPlanItem[]>>(`/api/v1/gymadmin/members/${memberId}/workouts`)).data,
  create: async (memberId: string, body: WorkoutPayload) =>
    (await apiClient.post<ApiResponse<WorkoutPlanItem>>(`/api/v1/gymadmin/members/${memberId}/workouts`, body)).data,
  update: async (id: string, body: Partial<WorkoutPayload>) =>
    (await apiClient.put<ApiResponse<WorkoutPlanItem>>(`/api/v1/gymadmin/workouts/${id}`, body)).data,
  remove: async (id: string) => (await apiClient.delete<ApiResponse<null>>(`/api/v1/gymadmin/workouts/${id}`)).data,
};

/** Member app (member profile → Member app card). */
export const memberAppApi = {
  status: async (memberId: string) => (await apiClient.get<ApiResponse<MemberAppStatus>>(`/api/v1/gymadmin/members/${memberId}/app`)).data,
  invite: async (memberId: string) =>
    (await apiClient.post<ApiResponse<{ invite: MemberAppInvite; status: MemberAppStatus }>>(`/api/v1/gymadmin/members/${memberId}/app`, { action: 'invite' })).data,
  setAccess: async (memberId: string, on: boolean) =>
    (await apiClient.post<ApiResponse<MemberAppStatus>>(`/api/v1/gymadmin/members/${memberId}/app`, { action: on ? 'on' : 'off' })).data,
};
