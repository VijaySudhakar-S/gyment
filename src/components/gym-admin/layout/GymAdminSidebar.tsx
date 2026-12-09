'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useGymAdmin } from '@/context/GymAdminContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { getInitials } from '@/utils/gymAdminHelpers';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { GymAdminProfileMenu } from './GymAdminProfileMenu';
import { GYM_ADMIN_NAV, GYM_ROUTE_REQUIREMENTS, OWNER_ONLY_ROUTES, isGymAdminRouteActive } from './navigation';

export const GymAdminSidebar: React.FC = () => {
  const pathname = usePathname();
  const {
    isSidebarCollapsed,
    toggleSidebar,
    isMobileSidebarOpen,
    setMobileSidebarOpen,
    gymName,
    hasFeature,
    hasAnalytics,
    planLoaded,
  } = useGymAdmin();

  // Hide pages the plan doesn't include (show everything until the plan loads)
  const allowed = (href: string) => {
    const r = GYM_ROUTE_REQUIREMENTS[href];
    if (OWNER_ONLY_ROUTES.includes(href) && user?.role && user.role !== 'GYM_ADMIN') return false;
    if (!r || !planLoaded) return true;
    return (!r.feature || hasFeature(r.feature)) && (!r.analytics || hasAnalytics(r.analytics));
  };


  // localStorage is only available after mount
  const [user, setUser] = useState<any>(null);
  useEffect(() => setUser(tokenStorage.getUser()), []);

  const displayGymName = gymName || user?.gymName || user?.gym?.name || '';
  const ownerName = user?.name || '';

  return (
    <AppSidebar
      portalId="gym-admin"
      sections={GYM_ADMIN_NAV.map((sec) => ({ ...sec, items: sec.items.filter((i) => allowed(i.href)) })).filter((sec) => sec.items.length > 0)}
      isActive={(href) => isGymAdminRouteActive(pathname, href)}
      collapsed={isSidebarCollapsed}
      onToggleCollapsed={toggleSidebar}
      mobileOpen={isMobileSidebarOpen}
      onMobileOpenChange={setMobileSidebarOpen}
      caption={displayGymName}
      user={{
        name: ownerName,
        caption: displayGymName,
        initials: user?.name ? getInitials(ownerName) : '',
      }}
      renderProfileMenu={(open, close, className) => (
        <GymAdminProfileMenu isOpen={open} onClose={close} className={className} />
      )}
    />
  );
};
