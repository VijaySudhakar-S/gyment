import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { EnquiryAction, EnquiryList, EnquiryPayload, EnquiryTab } from '@/types/enquiries';

export const enquiriesApi = {
  list: async (tab: EnquiryTab, search: string, page = 1, pageSize = 10) => (await apiClient.get<ApiResponse<EnquiryList>>('/api/v1/gymadmin/enquiries', { params: { tab, search, page, pageSize } })).data,
  add: async (p: EnquiryPayload) => (await apiClient.post<ApiResponse<unknown>>('/api/v1/gymadmin/enquiries', p)).data,
  act: async (id: string, a: EnquiryAction) => (await apiClient.patch<ApiResponse<unknown>>(`/api/v1/gymadmin/enquiries/${id}`, a)).data,
  remove: async (id: string) => (await apiClient.delete<ApiResponse<null>>(`/api/v1/gymadmin/enquiries/${id}`)).data,
};
