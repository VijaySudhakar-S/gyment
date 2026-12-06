import { apiClient } from '@/lib/api/axiosClient';
import { ApiResponse } from '@/types/api';
import { GymPaymentRecord, RecordPaymentDto } from '@/types/gymAdmin';
import type { DueRow, PaymentList, PaymentSummary, PaymentsOverview } from '@/types/paymentsPage';

export const paymentsApi = {
  getPayments: async (params?: {
    search?: string;
    limit?: number;
  }): Promise<ApiResponse<GymPaymentRecord[]>> => {
    const res = await apiClient.get<ApiResponse<GymPaymentRecord[]>>('/api/v1/gymadmin/payments', {
      params,
    });
    return res.data;
  },

  recordPayment: async (data: RecordPaymentDto): Promise<ApiResponse<GymPaymentRecord>> => {
    const res = await apiClient.post<ApiResponse<GymPaymentRecord>>('/api/v1/gymadmin/payments', data);
    return res.data;
  },
};


/** Payments page (summary, received list, dues). */
export const paymentsPageApi = {
  overview: async (range: string) => (await apiClient.get<ApiResponse<PaymentsOverview>>('/api/v1/gymadmin/payments/overview', { params: { range } })).data,
  summary: async () => (await apiClient.get<ApiResponse<PaymentSummary>>('/api/v1/gymadmin/payments/summary')).data,
  list: async (q: { page: number; pageSize: number; search: string; range: string; method: string; from?: string; to?: string }) => (await apiClient.get<ApiResponse<PaymentList>>('/api/v1/gymadmin/payments/list', { params: q })).data,
  dues: async (search = '') => (await apiClient.get<ApiResponse<DueRow[]>>('/api/v1/gymadmin/payments/dues', { params: { search } })).data,
};
