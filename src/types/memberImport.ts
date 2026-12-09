/** One spreadsheet row after the owner matched the columns. Dates are YYYY-MM-DD. */
export interface ImportRow {
  row: number; // row number in the sheet (for messages)
  name: string;
  phone: string;
  gender?: string;
  email?: string;
  address?: string;
  notes?: string;
  joinDate?: string;
  planId?: string | null;
  startDate?: string;
  endDate?: string;
  due?: number | string;
}

export interface ImportResult {
  row: number;
  ok: boolean;
  error?: string;
  memberCode?: string;
}

export interface ImportResponse {
  results: ImportResult[];
  created: number;
  failed: number;
  /** members the plan still allows (null = unlimited) */
  roomLeft: number | null;
}
