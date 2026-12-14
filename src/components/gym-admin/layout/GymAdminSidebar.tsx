'use client';

import type { StoredUser } from '@/types/user';
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MonitorPlay } from 'lucide-react';
import { useGymAdmin } from '@/context/GymAdminContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { getInitials } from '@/utils/gymAdminHelpers';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { GymAdminProfileMenu } from './GymAdminProfileMenu';
import { useGymRole } from '@/hooks/useGymRole';
import { usePermissions } from '@/hooks/usePermissions';
import { GYM_ADMIN_NAV, GYM_ROUTE_REQUIREMENTS, routeAllowed, isGymAdminRouteActive } from './navigation';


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
  const { role } = useGymRole();
  const perm = usePermissions();

  // Hide pages the plan doesn't include (show everything until the plan loads)
  const allowed = (href: string) => {
    const r = GYM_ROUTE_REQUIREMENTS[href];
    if (!r || !planLoaded) return true;
    return (!r.feature || hasFeature(r.feature)) && (!r.analytics || hasAnalytics(r.analytics));
  };


  // localStorage is only available after mount
  const [user, setUser] = useState<StoredUser>(null);
  useEffect(() => {
    const h = setTimeout(() => setUser(tokenStorage.getUser() as StoredUser), 0);
    return () => clearTimeout(h);
  }, []);

  const displayGymName = gymName || user?.gymName || user?.gym?.name || '';
  const ownerName = user?.name || '';

  return (
    <AppSidebar
      portalId="gym-admin"
      sections={[
        ...GYM_ADMIN_NAV.map((sec) => ({ ...sec, items: sec.items.filter((i) => allowed(i.href) && routeAllowed(i.href, role, perm)) })).filter((sec) => sec.items.length > 0),
        // demo only: open the other logins (front desk, trainer, member)
        ...((user as { demo?: boolean } | null)?.demo ? [{ items: [{ label: 'Demo logins', href: '/demo/roles', icon: MonitorPlay }] }] : []),
      ]}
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
