'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useSuperAdmin } from '@/context/SuperAdminContext';
import { AppBottomNav } from '@/components/layout/AppBottomNav';
import { SUPER_ADMIN_BOTTOM_NAV, isSuperAdminRouteActive } from '@/components/super-admin/sidebar/navigation';

export const MobileBottomNav: React.FC = () => {
  const pathname = usePathname();
  const { setMobileSidebarOpen } = useSuperAdmin();
  return (
    <AppBottomNav
      portalId="super-admin"
      items={SUPER_ADMIN_BOTTOM_NAV}
      isActive={(href) => isSuperAdminRouteActive(pathname, href)}
      onMore={() => setMobileSidebarOpen(true)}
    />
  );
};
