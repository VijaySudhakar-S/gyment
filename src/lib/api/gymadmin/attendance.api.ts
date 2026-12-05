import { apiClient } from '@/lib/api/axiosClient';
import { ApiResponse } from '@/types/api';
import { GymAttendanceRecord, CheckInMemberDto } from '@/types/gymAdmin';

export const attendanceApi = {
  /** Signed entrance QR payload for this gym (needs QR self check-in on the plan). */
  getEntranceQr: async (): Promise<ApiResponse<{ token: string; gymName: string }>> => {
    const res = await apiClient.get<ApiResponse<{ token: string; gymName: string }>>('/api/v1/gymadmin/attendance/qr');
    return res.data;
  },

  getTodayAttendance: async (): Promise<ApiResponse<GymAttendanceRecord[]>> => {
    const res = await apiClient.get<ApiResponse<GymAttendanceRecord[]>>('/api/v1/gymadmin/attendance/today');
    return res.data;
  },

  checkInMember: async (data: CheckInMemberDto): Promise<ApiResponse<GymAttendanceRecord>> => {
    const res = await apiClient.post<ApiResponse<GymAttendanceRecord>>('/api/v1/gymadmin/attendance/checkin', data);
    return res.data;
  },

  getAbsentees: async (days: number = 5): Promise<ApiResponse<any[]>> => {
    const res = await apiClient.get<ApiResponse<any[]>>(`/api/v1/gymadmin/attendance/absentees?days=${days}`);
    return res.data;
  },
};
