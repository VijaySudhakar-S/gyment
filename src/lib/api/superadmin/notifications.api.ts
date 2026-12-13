import apiClient from '@/lib/api/axiosClient';

import { NotificationItem, NotificationsQuery, NotificationsResponseData } from '@/types/notification';
import { ApiResponse } from '@/types/api';

export type { NotificationItem, NotificationsQuery, NotificationsResponseData };

const URL = '/api/v1/superadmin/notifications';
type MarkResult = { updated: number; unreadCount: number };

export const notificationsApi = {
  list: async (q: NotificationsQuery = {}) => {
    const response = await apiClient.get<ApiResponse<NotificationsResponseData>>(URL, { params: q });
    return response.data;
  },

  unreadCount: async () => {
    const response = await apiClient.get<ApiResponse<{ unreadCount: number; pendingPartners?: number }>>(URL, { params: { countOnly: 1 } });
    return response.data;
  },

  markAsRead: async (id: string) => (await apiClient.post<ApiResponse<MarkResult>>(URL, { id })).data,

  markAsUnread: async (id: string) => (await apiClient.post<ApiResponse<MarkResult>>(URL, { id, read: false })).data,

  markAllAsRead: async () => (await apiClient.post<ApiResponse<MarkResult>>(URL, { all: true })).data,
};
