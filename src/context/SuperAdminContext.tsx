'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

import { SuperAdminContextType } from '@/types/superAdminContext';
import { notificationsApi } from '@/lib/api/superadmin/notifications.api';

const SuperAdminContext = createContext<SuperAdminContextType | undefined>(undefined);
const POLL_MS = 60_000;

export const SuperAdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [pendingPartners, setPendingPartners] = useState<number>(0);
  const pathname = usePathname() || '';
  // The provider wraps the whole app: only poll inside the signed-in super-admin portal
  const inPortal = pathname.startsWith('/super-admin') && !pathname.startsWith('/super-admin/login');

  const toggleSidebar = () => setSidebarCollapsed(prev => !prev);

  /** Unread badge for the sidebar + bell. Cheap count-only call; refreshed every minute and when the tab regains focus. */
  const refreshUnread = useCallback(async () => {
    try {
      const r = await notificationsApi.unreadCount();
      if (r.status && r.data) {
        setUnreadCount(r.data.unreadCount);
        setPendingPartners(r.data.pendingPartners ?? 0);
      }
    } catch {
      /* not signed in yet or offline — keep the last value */
    }
  }, []);

  useEffect(() => {
    if (!inPortal) return;
    // first load + polling; initial call is deferred so it never runs synchronously inside the effect
    const first = setTimeout(refreshUnread, 0);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshUnread();
    }, POLL_MS);
    const onFocus = () => refreshUnread();
    window.addEventListener('focus', onFocus);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshUnread, inPortal]);

  return (
    <SuperAdminContext.Provider
      value={{
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        unreadCount,
        pendingPartners,
        setUnreadCount,
        refreshUnread,
      }}
    >
      {children}
    </SuperAdminContext.Provider>
  );
};

export const useSuperAdmin = () => {
  const context = useContext(SuperAdminContext);
  if (!context) {
    throw new Error('useSuperAdmin must be used within a SuperAdminProvider');
  }
  return context;
};
