import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { ExpenseMonth, ExpensePayload, ExpenseRow, ProfitPoint } from '@/types/expenses';

export const expensesApi = {
  trend: async (n = 6) => (await apiClient.get<ApiResponse<ProfitPoint[]>>('/api/v1/gymadmin/expenses', { params: { trend: n } })).data,
  month: async (month: string, page = 1) => (await apiClient.get<ApiResponse<ExpenseMonth>>('/api/v1/gymadmin/expenses', { params: { month, page, pageSize: 20 } })).data,
  add: async (p: ExpensePayload) => (await apiClient.post<ApiResponse<ExpenseRow>>('/api/v1/gymadmin/expenses', p)).data,
  update: async (id: string, p: ExpensePayload) => (await apiClient.put<ApiResponse<ExpenseRow>>(`/api/v1/gymadmin/expenses/${id}`, p)).data,
  remove: async (id: string) => (await apiClient.delete<ApiResponse<null>>(`/api/v1/gymadmin/expenses/${id}`)).data,
  copyLastMonth: async (month: string, copy: string[]) => (await apiClient.post<ApiResponse<{ copied: number }>>('/api/v1/gymadmin/expenses', { month, copy })).data,
};
