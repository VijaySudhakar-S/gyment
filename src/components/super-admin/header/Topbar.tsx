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
  const { setMobileSidebarOpen, unreadCount } = useSuperAdmin();
  const user = tokenStorage.getUser<{ name?: string }>();

  return (
    <AppTopbar
      title={title}
      subtitle={subtitle}
      actions={actions}
      onOpenMobileNav={() => setMobileSidebarOpen(true)}
      userInitials={user?.name ? nameInitials(user.name) : ''}
      unreadCount={unreadCount}
      renderNotifications={(open, close) => <NotificationPanel isOpen={open} onClose={close} />}
      renderProfileMenu={(open, close) => <ProfileMenu isOpen={open} onClose={close} />}
    />
  );
};
