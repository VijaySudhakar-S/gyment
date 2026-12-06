import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { GymAnalytics } from '@/types/analyticsGym';

export interface AnalyticsQuery {
  range: string;
  from?: string;
  to?: string;
  cfrom?: string;
  cto?: string;
  /** period = only what the filter changes; static = lists/charts that don't */
  part?: 'all' | 'period' | 'static';
}

export const analyticsApi = {
  get: async (q: AnalyticsQuery) => (await apiClient.get<ApiResponse<GymAnalytics>>('/api/v1/gymadmin/analytics', { params: q })).data,
  /** Downloads a CSV through the authenticated client. */
  exportCsv: async (type: 'members' | 'payments' | 'checkins', q: AnalyticsQuery) => {
    const res = await apiClient.get<Blob>('/api/v1/gymadmin/analytics/export', { params: { ...q, type }, responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}-${q.from || q.range}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },
};
