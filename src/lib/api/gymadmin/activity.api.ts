import { apiClient } from '@/lib/api/axiosClient';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { env } from '@/config/env';
import type { ApiResponse } from '@/types/api';
import type { ActivityGroup, ActivityLogItem } from '@/types/activityLog';

export interface ActivityPage { items: ActivityLogItem[]; total: number; totalPages: number; page: number; pageSize: number }

export const activityApi = {
  list: async (q: { group: ActivityGroup; actor: string; page: number; pageSize: number; search: string }) =>
    (await apiClient.get<ApiResponse<ActivityPage>>('/api/v1/gymadmin/activity', { params: q })).data,
};

/** Download a CSV (members / payments / checkins). Uses fetch so the browser gets the file as it streams. */
export async function downloadExport(kind: 'members' | 'payments' | 'checkins') {
  const res = await fetch(`${env.apiUrl}/api/v1/gymadmin/export?kind=${kind}`, { headers: { Authorization: `Bearer ${tokenStorage.getToken() ?? ''}` } });
  if (!res.ok) {
    const j = await res.json().catch(() => null);
    throw new Error(j?.message || 'Could not download.');
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? `${kind}.csv`;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
