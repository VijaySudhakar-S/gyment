import { apiClient } from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { ImportResponse, ImportRow } from '@/types/memberImport';

export const memberImportApi = {
  run: async (rows: ImportRow[], commit: boolean) => (await apiClient.post<ApiResponse<ImportResponse>>('/api/v1/gymadmin/members/import', { rows, commit }, { timeout: 120_000 })).data,
};
