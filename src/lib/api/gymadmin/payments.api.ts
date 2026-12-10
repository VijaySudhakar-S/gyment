import { apiClient } from '@/lib/api/axiosClient';
import { ApiResponse } from '@/types/api';
import { GymPaymentRecord, RecordPaymentDto } from '@/types/gymAdmin';
import type { DueList, PaymentList, PaymentSummary } from '@/types/paymentsPage';



/** Payments page (summary, received list, dues). */
export const paymentsPageApi = {
  summary: async () => (await apiClient.get<ApiResponse<PaymentSummary>>('/api/v1/gymadmin/payments/summary')).data,
  list: async (q: { page: number; pageSize: number; search: string; range: string; method: string; from?: string; to?: string }) => (await apiClient.get<ApiResponse<PaymentList>>('/api/v1/gymadmin/payments/list', { params: q })).data,
  dues: async (q: { page: number; pageSize: number; search: string }) => (await apiClient.get<ApiResponse<DueList>>('/api/v1/gymadmin/payments/dues', { params: q })).data,
};
