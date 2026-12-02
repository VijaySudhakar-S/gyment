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
  const { sidebarCollapsed, toggleSidebar, mobileSidebarOpen, setMobileSidebarOpen } = useSuperAdmin();
  const user = tokenStorage.getUser<{ name?: string; email?: string }>();

  return (
    <AppSidebar
      portalId="super-admin"
      sections={SUPER_ADMIN_NAV}
      isActive={(href) => isSuperAdminRouteActive(pathname, href)}
      collapsed={sidebarCollapsed}
      onToggleCollapsed={toggleSidebar}
      mobileOpen={mobileSidebarOpen}
      onMobileOpenChange={setMobileSidebarOpen}
      caption="Super Admin"
      user={{
        name: user?.name || 'Super Admin',
        caption: user?.email || 'Super Admin',
        initials: nameInitials(user?.name),
      }}
      renderProfileMenu={(open, close, className) => (
        <ProfileMenu isOpen={open} onClose={close} className={className} />
      )}
    />
  );
};
