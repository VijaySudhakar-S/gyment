'use client';

import { useGymBilling } from '@/hooks/useGymBilling';

import type { StoredUser } from '@/types/user';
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
import type { GymAdminTopbarProps, GymNotice } from '@/types/header';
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
 '/team': {
 title: 'Team',
 subtitle: 'Admins, front desk and trainers.',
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



export const GymAdminTopbar: React.FC<GymAdminTopbarProps> = ({ title, subtitle, actions, fab }) => {
  const pathname = usePathname();
  const { setMobileSidebarOpen } = useGymAdmin();

  // Notifications are not wired to an API yet — the panel shows its empty state.
  const [notifications, setNotifications] = useState<GymNotice[]>([]);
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
      badge={<TrialChip />}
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

/** "Trial · 9 days left" — shown to the owner for the whole trial, not only the last days. */
function TrialChip() {
  const b = useGymBilling();
  if (!b?.isOwner || !b.isTrial || !b.renewalDate) return null;
  const today = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()) + 'T00:00:00+05:30');
  const end = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(b.renewalDate)) + 'T00:00:00+05:30');
  const left = Math.max(0, Math.round((end.getTime() - today.getTime()) / 86_400_000));
  const urgent = left <= 3;
  return (
    <span
      title={`Free trial ends ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}`}
      className={`hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12px] font-semibold whitespace-nowrap border ${
        urgent ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-500/10 dark:border-amber-500/25 dark:text-amber-200' : 'bg-white/70 dark:bg-white/5 border-[#2fae68]/20 text-[#1f8954] dark:text-[#6ee7a0]'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${urgent ? 'bg-amber-500' : 'bg-[#2fae68]'}`} />
      Trial · {left === 0 ? 'ends today' : `${left} day${left === 1 ? '' : 's'} left`}
    </span>
  );
}
