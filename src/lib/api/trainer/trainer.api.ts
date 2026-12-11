import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type {
  TrainerFloor,
  TrainerMe,
  TrainerMemberDetail,
  TrainerMemberList,
  TrainerMemberLite,
  TrainerMeasurementPayload,
  TrainerMemberPatch,
  TemplateApi,
  TrainerLeaderRow,
  TrainerTemplate,
  TrainerTemplateList,
  TrainerWorkout,
  TrainerWorkoutPayload,
} from '@/types/trainer';

const data = <T>(p: Promise<{ data: ApiResponse<T> }>) => p.then((r) => r.data.data);

export const trainerApi = {
  me: () => data<TrainerMe>(apiClient.get('/api/v1/trainer/me')),
  leaderboard: () => data<TrainerLeaderRow[]>(apiClient.get('/api/v1/trainer/leaderboard')),
  floor: () => data<TrainerFloor>(apiClient.get('/api/v1/trainer/floor')),
  lookup: (search: string) => data<TrainerMemberLite[]>(apiClient.get('/api/v1/trainer/floor', { params: { search } })),
  members: (params: { page?: number; pageSize?: number; search?: string; filter?: 'all' | 'no_workout' | 'inactive' }) =>
    data<TrainerMemberList>(apiClient.get('/api/v1/trainer/members', { params })),
  member: (id: string) => data<TrainerMemberDetail>(apiClient.get(`/api/v1/trainer/members/${id}`)),
  updateMember: (id: string, patch: TrainerMemberPatch) => data<{ id: string }>(apiClient.patch(`/api/v1/trainer/members/${id}`, patch)),
  templates: (params: { page?: number; pageSize?: number; search?: string }) => data<TrainerTemplateList>(apiClient.get('/api/v1/trainer/templates', { params })),
  createTemplate: (p: TrainerWorkoutPayload) => data<TrainerTemplate>(apiClient.post('/api/v1/trainer/templates', p)),
  updateTemplate: (id: string, p: TrainerWorkoutPayload) => data<TrainerTemplate>(apiClient.put(`/api/v1/trainer/templates/${id}`, p)),
  deleteTemplate: (id: string) => data(apiClient.delete(`/api/v1/trainer/templates/${id}`)),
  checkIn: (id: string) => data<{ id: string; checkIn: string; day: string }>(apiClient.post(`/api/v1/trainer/members/${id}/checkin`)),
  addNote: (id: string, body: string) => data<{ id: string }>(apiClient.post(`/api/v1/trainer/members/${id}/notes`, { body })),
  deleteNote: (id: string, noteId: string) => data(apiClient.delete(`/api/v1/trainer/members/${id}/notes`, { data: { noteId } })),
  addMeasurement: (id: string, payload: TrainerMeasurementPayload) => data<{ id: string }>(apiClient.post(`/api/v1/trainer/members/${id}/measurements`, payload)),
  deleteMeasurement: (id: string, measurementId: string) => data(apiClient.delete(`/api/v1/trainer/members/${id}/measurements`, { data: { measurementId } })),
  createWorkout: (memberId: string, payload: TrainerWorkoutPayload) => data<TrainerWorkout>(apiClient.post(`/api/v1/trainer/members/${memberId}/workouts`, payload)),
  updateWorkout: (workoutId: string, payload: Partial<TrainerWorkoutPayload>) => data<TrainerWorkout>(apiClient.put(`/api/v1/trainer/workouts/${workoutId}`, payload)),
  deleteWorkout: (workoutId: string) => data(apiClient.delete(`/api/v1/trainer/workouts/${workoutId}`)),
  /** Shared with the gym app: any signed-in gym user can change their own password. */
  changePassword: (payload: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    apiClient.post<ApiResponse<unknown>>('/api/v1/gymadmin/settings/password', payload).then((r) => r.data),
};

/** Trainer app side of shared templates (same shape as the gym admin's). */
export const trainerTemplatesApi: TemplateApi = {
  list: (params) => trainerApi.templates(params),
  create: (p) => trainerApi.createTemplate(p),
  update: (id, p) => trainerApi.updateTemplate(id, p),
  remove: (id) => trainerApi.deleteTemplate(id),
};
