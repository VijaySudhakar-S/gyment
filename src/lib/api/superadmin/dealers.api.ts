import apiClient from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { AdminDealerDetail, AdminDealerRow, DealerPartnerReport, DealerPayoutSlip, DealerSettings, DealerStatusT, PayoutDue } from '@/types/dealer';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { env } from '@/config/env';

export interface DealerListResponse {
  items: AdminDealerRow[];
  total: number;
  page: number;
  pages: number;
  counts: Record<DealerStatusT, number>;
}

const get = async <T,>(url: string, params?: object) => (await apiClient.get<ApiResponse<T>>(url, { params })).data;

export const dealersApi = {
  list: (q: { status?: string; search?: string; page?: number }) => get<DealerListResponse>('/api/v1/superadmin/dealers', q),
  detail: (id: string) => get<AdminDealerDetail>(`/api/v1/superadmin/dealers/${id}`),
  setStatus: async (id: string, action: 'approve' | 'reject' | 'suspend' | 'resume', reason?: string) =>
    (await apiClient.post<ApiResponse<{ status: DealerStatusT }>>(`/api/v1/superadmin/dealers/${id}`, { action, reason })).data,
  resetPin: async (id: string) => (await apiClient.post<ApiResponse<{ pin: string }>>(`/api/v1/superadmin/dealers/${id}`, { action: 'reset_pin' })).data,
  update: async (id: string, body: { name: string; phone: string; city: string; area: string; email: string; upiId: string; pan: string }) =>
    (await apiClient.patch<ApiResponse<{ ok: boolean }>>(`/api/v1/superadmin/dealers/${id}`, body)).data,
  payoutSlip: (id: string) => get<DealerPayoutSlip>('/api/v1/superadmin/dealers/payout-slip', { id }),
  report: () => get<DealerPartnerReport>('/api/v1/superadmin/dealers/report'),
  createDemoGym: async () => (await apiClient.post<ApiResponse<{ gymId: string; name: string }>>('/api/v1/superadmin/dealers/demo-gym')).data,
  /** downloads the payouts CSV (from / to as YYYY-MM-DD, both optional) */
  exportPayouts: async (from?: string, to?: string) => {
    const qs = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) });
    const r = await fetch(`${env.apiUrl}/api/v1/superadmin/dealers/payouts-export?${qs}`, { headers: { Authorization: `Bearer ${tokenStorage.getToken() ?? ''}` } });
    if (!r.ok) throw new Error('Could not download the file. Please try again.');
    const name = /filename="([^"]+)"/.exec(r.headers.get('Content-Disposition') ?? '')?.[1] ?? 'partner-payouts.csv';
    const url = URL.createObjectURL(await r.blob());
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
  },
  payouts: () => get<{ items: PayoutDue[]; minPayout: number }>('/api/v1/superadmin/dealers/payouts'),
  pay: async (id: string, body: { reference: string; method: string; tds: number; paidAt: string; note?: string }) =>
    (await apiClient.post<ApiResponse<{ id: string; amount: number; tds: number; net: number }>>(`/api/v1/superadmin/dealers/${id}/pay`, body)).data,
  settings: () => get<{ settings: DealerSettings; gyms: { id: string; name: string; city: string | null }[] }>('/api/v1/superadmin/dealers/settings'),
  saveSettings: async (s: DealerSettings) => (await apiClient.put<ApiResponse<DealerSettings>>('/api/v1/superadmin/dealers/settings', s)).data,
  gymDealer: (gymId: string) => get<{ id: string; name: string; code: string; phone: string; linkedAt: string } | null>(`/api/v1/superadmin/gyms/${gymId}/dealer`),
  linkGym: async (gymId: string, code: string) =>
    (await apiClient.put<ApiResponse<{ dealer: { id: string; name: string; code: string } | null }>>(`/api/v1/superadmin/gyms/${gymId}/dealer`, { code })).data,
};
