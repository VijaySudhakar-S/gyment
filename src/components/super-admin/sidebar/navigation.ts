import {
  LayoutDashboard,
  Dumbbell,
  CreditCard,
  Package,
  Users,
  IndianRupee,
  BarChart3,
  Bell,
  Settings,
  Handshake,
} from 'lucide-react';
import type { AppNavSection } from '@/components/layout/AppSidebar';

export const SUPER_ADMIN_NAV: AppNavSection[] = [
  { items: [{ label: 'Dashboard', href: '/super-admin', icon: LayoutDashboard }] },
  {
    title: 'Manage',
    items: [
      { label: 'Gyms', href: '/super-admin/gyms', icon: Dumbbell },
      { label: 'Subscriptions', href: '/super-admin/subscriptions', icon: CreditCard },
      { label: 'Plans', href: '/super-admin/plans', icon: Package },
      { label: 'Users', href: '/super-admin/users', icon: Users },
      { label: 'Partners', href: '/super-admin/dealers', icon: Handshake },
    ],
  },
  {
    title: 'Insights',
    items: [
      { label: 'Revenue', href: '/super-admin/revenue', icon: IndianRupee },
      { label: 'Reports', href: '/super-admin/reports', icon: BarChart3 },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Notifications', href: '/super-admin/notifications', icon: Bell },
      { label: 'Settings', href: '/super-admin/settings', icon: Settings },
    ],
  },
];

export const SUPER_ADMIN_BOTTOM_NAV = [
  { label: 'Home', href: '/super-admin', icon: LayoutDashboard },
  { label: 'Gyms', href: '/super-admin/gyms', icon: Dumbbell },
  { label: 'Subs', href: '/super-admin/subscriptions', icon: CreditCard },
  { label: 'Revenue', href: '/super-admin/revenue', icon: IndianRupee },
];

export function isSuperAdminRouteActive(pathname: string | null, href: string) {
  const current = (pathname || '/super-admin').replace(/\/$/, '') || '/super-admin';
  const target = href.replace(/\/$/, '');
  if (target === '/super-admin') return current === '/super-admin';
  return current === target || current.startsWith(target + '/');
}

import { initials2 } from '@/lib/formatters';

/** Avatar initials for the signed-in admin. */
export const nameInitials = (name?: string | null, fallback = 'SA') => initials2(name, fallback);
