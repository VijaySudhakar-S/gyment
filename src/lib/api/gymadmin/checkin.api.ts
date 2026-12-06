import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { CheckInBoard, CheckInCandidate, MissingMember } from '@/types/checkin';

export const checkinApi = {
  search: async (q: string, signal?: AbortSignal) => (await apiClient.get<ApiResponse<CheckInCandidate[]>>('/api/v1/gymadmin/checkin/search', { params: { q }, signal })).data,
  today: async () => (await apiClient.get<ApiResponse<CheckInBoard>>('/api/v1/gymadmin/checkin/today')).data,
  missing: async (days = 5) => (await apiClient.get<ApiResponse<MissingMember[]>>('/api/v1/gymadmin/checkin/missing', { params: { days } })).data,
  entranceQr: async () => (await apiClient.get<ApiResponse<{ token: string; gymName: string }>>('/api/v1/gymadmin/attendance/qr')).data,
};
