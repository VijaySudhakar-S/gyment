export type EnquiryStatus = 'NEW' | 'FOLLOW_UP' | 'JOINED' | 'LOST';
export type EnquiryTab = 'today' | 'open' | 'joined' | 'lost';

export interface EnquiryRow {
  id: string;
  name: string;
  phone: string;
  interest: string | null;
  source: string | null;
  status: EnquiryStatus;
  followUpDate: string | null; // YYYY-MM-DD
  note: string | null;
  lastContactAt: string | null;
  memberId: string | null;
  createdAt: string;
  /** a member with this phone already exists */
  existingMemberId: string | null;
}

export interface EnquiryList {
  items: EnquiryRow[];
  counts: Record<EnquiryTab, number>;
  total: number;
  page: number;
  pageSize: number;
}

export interface EnquiryPayload {
  name: string;
  phone: string;
  interest?: string;
  source?: string;
  followUpDate?: string | null;
  note?: string;
}

export type EnquiryAction =
  | { action: 'contacted'; next?: string | null }
  | { action: 'lost' }
  | { action: 'reopen' }
  | { action: 'joined'; memberId: string }
  | ({ action: 'edit' } & EnquiryPayload);

export const ENQUIRY_SOURCES = ['Walk-in', 'Phone call', 'WhatsApp', 'Instagram', 'Friend', 'Other'] as const;
