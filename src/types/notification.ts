export type NotificationCategory = 'billing' | 'gyms';
export type NotificationSeverity = 'urgent' | 'warning' | 'info' | 'success';
export type NotificationKind = 'OVERDUE' | 'GRACE' | 'SUSPENDED' | 'RENEWAL_DUE' | 'TRIAL_ENDING' | 'PAYMENT' | 'NEW_GYM' | 'PARTNER_APPLICATION';

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  /** ISO time the notification happened */
  at: string;
  gymId: string | null;
  gymName: string | null;
  href: string | null;
  amount: number | null;
  read: boolean;
}

/** Server-side feed item (read state is added per admin). */
export type NotificationFeedItem = Omit<NotificationItem, 'read'>;

export interface NotificationsQuery {
  page?: number;
  pageSize?: number;
  status?: 'all' | 'unread';
  category?: 'all' | NotificationCategory;
}

export interface NotificationsResponseData {
  items: NotificationItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  unreadCount: number;
  counts: { all: number; billing: number; gyms: number };
}

export type NotificationDTO = NotificationItem;
