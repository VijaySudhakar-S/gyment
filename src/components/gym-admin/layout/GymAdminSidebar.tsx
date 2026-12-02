'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useGymAdmin } from '@/context/GymAdminContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { getInitials } from '@/utils/gymAdminHelpers';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { GymAdminProfileMenu } from './GymAdminProfileMenu';
import { GYM_ADMIN_NAV, isGymAdminRouteActive } from './navigation';

export const GymAdminSidebar: React.FC = () => {
  const pathname = usePathname();
  const { isSidebarCollapsed, toggleSidebar, isMobileSidebarOpen, setMobileSidebarOpen, gymName } =
    useGymAdmin();

  // localStorage is only available after mount
  const [user, setUser] = useState<any>(null);
  useEffect(() => setUser(tokenStorage.getUser()), []);

  const displayGymName = gymName || user?.gymName || user?.gym?.name || 'Your gym';
  const ownerName = user?.name || 'Gym Owner';
  const role = user?.role ? String(user.role).replace('_', ' ').toLowerCase() : 'admin';

  return (
    <AppSidebar
      portalId="gym-admin"
      sections={GYM_ADMIN_NAV}
      isActive={(href) => isGymAdminRouteActive(pathname, href)}
      collapsed={isSidebarCollapsed}
      onToggleCollapsed={toggleSidebar}
      mobileOpen={isMobileSidebarOpen}
      onMobileOpenChange={setMobileSidebarOpen}
      caption={displayGymName}
      user={{
        name: ownerName,
        caption: role.charAt(0).toUpperCase() + role.slice(1),
        initials: user?.name ? getInitials(ownerName) : 'GO',
      }}
      renderProfileMenu={(open, close, className) => (
        <GymAdminProfileMenu isOpen={open} onClose={close} className={className} />
      )}
    />
  );
};
