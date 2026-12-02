'use client';

import React from 'react';
import { useSuperAdmin } from '@/context/SuperAdminContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { AppTopbar } from '@/components/layout/AppTopbar';
import { nameInitials } from '@/components/super-admin/sidebar/navigation';
import { NotificationPanel } from './NotificationPanel';
import { ProfileMenu } from './ProfileMenu';
import { TopbarProps } from '@/types/header';

export const Topbar: React.FC<TopbarProps> = ({ title, subtitle, actions }) => {
  const { setMobileSidebarOpen } = useSuperAdmin();
  const user = tokenStorage.getUser<{ name?: string }>();

  // Unread state is owned by NotificationPanel / notifications page
  const unreadNotifCount = 0;

  return (
    <AppTopbar
      title={title}
      subtitle={subtitle}
      actions={actions}
      onOpenMobileNav={() => setMobileSidebarOpen(true)}
      userInitials={nameInitials(user?.name)}
      unreadCount={unreadNotifCount}
      renderNotifications={(open, close) => <NotificationPanel isOpen={open} onClose={close} />}
      renderProfileMenu={(open, close) => <ProfileMenu isOpen={open} onClose={close} />}
    />
  );
};
