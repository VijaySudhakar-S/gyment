/** CSV export (POST /api/v1/superadmin/reports). */
export type ExportType = 'gyms' | 'subscriptions' | 'revenue' | 'users';

export interface ExportResponseData {
  filename: string;
  mimeType: string;
  content: string;
}

