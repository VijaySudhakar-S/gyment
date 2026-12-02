'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useGymAdmin } from '@/context/GymAdminContext';
import { AppBottomNav } from '@/components/layout/AppBottomNav';
import { GYM_ADMIN_BOTTOM_NAV, isGymAdminRouteActive } from './navigation';

export const GymAdminBottomNav: React.FC = () => {
  const pathname = usePathname();
  const { setMobileSidebarOpen } = useGymAdmin();
  return (
    <AppBottomNav
      portalId="gym-admin"
      items={GYM_ADMIN_BOTTOM_NAV}
      isActive={(href) => isGymAdminRouteActive(pathname, href)}
      onMore={() => setMobileSidebarOpen(true)}
    />
  );
};
