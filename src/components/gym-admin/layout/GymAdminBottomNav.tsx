'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useGymAdmin } from '@/context/GymAdminContext';
import { AppBottomNav } from '@/components/layout/AppBottomNav';
import { GYM_ADMIN_BOTTOM_NAV, GYM_ROUTE_REQUIREMENTS, isGymAdminRouteActive } from './navigation';

export const GymAdminBottomNav: React.FC = () => {
  const pathname = usePathname();
  const { setMobileSidebarOpen, hasFeature, hasAnalytics, planLoaded } = useGymAdmin();
  // Hide pages the plan doesn't include (show everything until the plan loads)
  const allowed = (href: string) => {
    const r = GYM_ROUTE_REQUIREMENTS[href];
    if (!r || !planLoaded) return true;
    return (!r.feature || hasFeature(r.feature)) && (!r.analytics || hasAnalytics(r.analytics));
  };

  return (
    <AppBottomNav
      portalId="gym-admin"
      items={GYM_ADMIN_BOTTOM_NAV.filter((i) => allowed(i.href))}
      isActive={(href) => isGymAdminRouteActive(pathname, href)}
      onMore={() => setMobileSidebarOpen(true)}
    />
  );
};
