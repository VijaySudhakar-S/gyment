import React from 'react';

export interface SuperAdminContextType {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  toggleSidebar: () => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  /** Unread notifications for the signed-in admin (sidebar + bell badge) */
  unreadCount: number;
  setUnreadCount: React.Dispatch<React.SetStateAction<number>>;
  refreshUnread: () => Promise<void>;
  /** Partner applications waiting for approval (Partners menu badge) */
  pendingPartners: number;
}
