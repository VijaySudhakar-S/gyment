'use client';

import Link from 'next/link';
import { apiClient } from '@/lib/api/axiosClient';
import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
 Clock,
 IndianRupee,
 Users as UsersIcon,
} from 'lucide-react';
import { useGymAdmin } from '@/context/GymAdminContext';
import type { FabItem } from '@/components/layout/MobileFab';
import { AppTopbar } from '@/components/layout/AppTopbar';
import { getInitials } from '@/utils/gymAdminHelpers';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { GymAdminProfileMenu } from './GymAdminProfileMenu';

const PAGE_HEADERS: Record<string, { title: string; subtitle: string }> = {
 '/dashboard': {
 title: 'Dashboard',
 subtitle:"Here's what's happening at your gym today.",
 },
 '/members': {
 title: 'Members',
 subtitle: 'Manage your gym members and membership information.',
 },
 '/memberships': {
 title: 'Membership Plans',
 subtitle: 'Configure packages, durations, and pricing you sell to members.',
 },
 '/attendance': {
 title: 'Check-in',
 subtitle: 'Find a member and let them in — or let them scan the entrance QR.',
 },
 '/payments': {
 title: 'Payments',
 subtitle: 'Track collections and payment history.',
 },
 '/trainers': {
 title: 'Trainers',
 subtitle: 'Manage trainers and their assigned members.',
 },
 '/staff': {
 title: 'Staff',
 subtitle: 'Manage staff accounts for your gym.',
 },
 '/reports': {
 title: 'Analytics',
 subtitle: 'Understand how your gym is performing.',
 },
 '/settings': {
 title: 'Settings',
 subtitle: 'Manage your gym profile, plan and preferences.',
 },
};

type StoredUser = { name?: string; role?: string; gymName?: string; gym?: { name?: string } } | null;

export interface GymAdminTopbarProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  /** Floating button(s) on phones */
  fab?: FabItem[];
}

export const GymAdminTopbar: React.FC<GymAdminTopbarProps> = ({ title, subtitle, actions, fab }) => {
  const pathname = usePathname();
  const { setMobileSidebarOpen } = useGymAdmin();

  // Notifications are not wired to an API yet — the panel shows its empty state.
  const [notifications, setNotifications] = useState<{ id: string; type: string; memberId: string; href?: string; title: string; description: string; at: string }[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => apiClient.get('/api/v1/gymadmin/notifications').then((r) => alive && setNotifications(r.data?.data ?? [])).catch(() => {});
    load();
    const t = setInterval(load, 120_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const currentPath = pathname || '/dashboard';
  const headerInfo = PAGE_HEADERS[currentPath] || {
    title: 'Gym Admin',
    subtitle: 'Gym management portal',
  };

  const [user, setUser] = useState<StoredUser>(null);
  useEffect(() => {
    const h = setTimeout(() => setUser(tokenStorage.getUser() as StoredUser), 0);
    return () => clearTimeout(h);
  }, []);

  const gymName = user?.gymName || user?.gym?.name || 'your gym';
  const displayTitle = title || headerInfo.title;
  const displaySubtitle =
    subtitle !== undefined ? subtitle : headerInfo.subtitle ? headerInfo.subtitle.replace('your gym', gymName) : '';

  return (
    <AppTopbar
      title={displayTitle}
      subtitle={displaySubtitle}
      actions={actions}
      fab={fab}
      onOpenMobileNav={() => setMobileSidebarOpen(true)}
      userInitials={user?.name ? getInitials(user.name) : ''}
      unreadCount={notifications.length}
      renderProfileMenu={(open, close) => <GymAdminProfileMenu isOpen={open} onClose={close} />}
      renderNotifications={(open, close) =>
        open ? (
          <div className="fixed inset-x-3 top-18 sm:absolute sm:inset-x-auto sm:top-13 sm:right-0 sm:w-92 bg-white border border-gyment-border rounded-2xl shadow-[0_16px_40px_rgba(0,0,0,0.15)] z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gyment-border bg-gyment-bg/50 font-bold text-sm text-gyment-text">
              <span>Notifications</span>
              <button
                type="button"
                onClick={close}
                className="text-xs font-semibold text-gyment-muted hover:text-gyment-text cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-gyment-border">
              {notifications.length > 0 ? (
                notifications.map((n) => (
                  <Link key={n.id} href={n.href ?? `/members/${n.memberId}`} onClick={close} className="p-3.5 hover:bg-gyment-bg transition-colors flex gap-3 text-xs !text-gyment-text">
                    <div className="w-8 h-8 rounded-lg bg-primary-light text-primary-dark flex items-center justify-center shrink-0">
                      {n.type === 'EXPIRY' ? (
                        <Clock className="w-4 h-4" />
                      ) : n.type === 'PAYMENT' ? (
                        <IndianRupee className="w-4 h-4" />
                      ) : (
                        <UsersIcon className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-gyment-text">{n.title}</div>
                      <div className="text-gyment-muted text-[11px] mt-0.5">{n.description}</div>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-gyment-muted">You’re all caught up — nothing needs you right now.</div>
              )}
            </div>
          </div>
        ) : null
      }
    />
  );
};
