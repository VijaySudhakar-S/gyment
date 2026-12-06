import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { CreateTrainerPayload, ResetPasswordPayload, TrainerItem, TrainerList, TrainerListQuery, TrainerOption, UpdateTrainerPayload } from '@/types/team';

const BASE = '/api/v1/gymadmin/trainers';

export const trainersApi = {
  /** Paged list with search + status filter (Trainers page). */
  listTrainers: async (q: TrainerListQuery) => (await apiClient.get<ApiResponse<TrainerList>>(BASE, { params: q })).data,

  /** Active / on-leave trainers for dropdowns (members). */
  getTrainers: async () => (await apiClient.get<ApiResponse<TrainerOption[]>>(BASE, { params: { view: 'options' } })).data,

  getTrainerById: async (id: string) => (await apiClient.get<ApiResponse<TrainerItem>>(`${BASE}/${id}`)).data,

  createTrainer: async (data: CreateTrainerPayload) => (await apiClient.post<ApiResponse<TrainerItem>>(BASE, data)).data,

  updateTrainer: async (id: string, data: UpdateTrainerPayload) => (await apiClient.put<ApiResponse<TrainerItem>>(`${BASE}/${id}`, data)).data,

  deleteTrainer: async (id: string) => (await apiClient.delete<ApiResponse<{ id: string; name: string; unassignedMembers: number }>>(`${BASE}/${id}`)).data,

  resetTrainerPassword: async (id: string, data: ResetPasswordPayload) => (await apiClient.post<ApiResponse<{ id: string }>>(`${BASE}/${id}/password`, data)).data,
};
