'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useSuperAdmin } from '@/context/SuperAdminContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { ProfileMenu } from '@/components/super-admin/header/ProfileMenu';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { SUPER_ADMIN_NAV, isSuperAdminRouteActive, nameInitials } from './navigation';

export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar, mobileSidebarOpen, setMobileSidebarOpen, unreadCount, pendingPartners } = useSuperAdmin();
  const sections = React.useMemo(
    () =>
      SUPER_ADMIN_NAV.map((sec) => ({
        ...sec,
        items: sec.items.map((it) =>
          it.href === '/super-admin/notifications' ? { ...it, badge: unreadCount } : it.href === '/super-admin/dealers' ? { ...it, badge: pendingPartners } : it,
        ),
      })),
    [unreadCount, pendingPartners],
  );
  const user = tokenStorage.getUser<{ name?: string; email?: string }>();

  return (
    <AppSidebar
      portalId="super-admin"
      sections={sections}
      isActive={(href) => isSuperAdminRouteActive(pathname, href)}
      collapsed={sidebarCollapsed}
      onToggleCollapsed={toggleSidebar}
      mobileOpen={mobileSidebarOpen}
      onMobileOpenChange={setMobileSidebarOpen}
      caption="Super Admin"
      user={{
        name: user?.name ?? '',
        caption: user?.email ?? '',
        initials: user?.name ? nameInitials(user.name) : '',
      }}
      renderProfileMenu={(open, close, className) => (
        <ProfileMenu isOpen={open} onClose={close} className={className} />
      )}
    />
  );
};
