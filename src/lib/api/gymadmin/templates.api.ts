import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { TemplateApi, TrainerTemplate, TrainerTemplateList, TrainerWorkoutPayload } from '@/types/trainer';

const data = <T>(p: Promise<{ data: ApiResponse<T> }>) => p.then((r) => r.data.data as T);
const BASE = '/api/v1/gymadmin/templates';

/** Gym admin side of shared workout templates (same shape as the trainer app's). */
export const adminTemplatesApi: TemplateApi = {
  list: (params) => data<TrainerTemplateList>(apiClient.get(BASE, { params })),
  create: (p: TrainerWorkoutPayload) => data<TrainerTemplate>(apiClient.post(BASE, p)),
  update: (id: string, p: TrainerWorkoutPayload) => data<TrainerTemplate>(apiClient.put(`${BASE}/${id}`, p)),
  remove: (id: string) => data<unknown>(apiClient.delete(`${BASE}/${id}`)),
};
