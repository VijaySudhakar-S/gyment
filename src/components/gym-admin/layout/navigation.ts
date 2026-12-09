import {
  LayoutDashboard,
  Users,
  CreditCard,
  CheckCircle2,
  ReceiptIndianRupee,
  Dumbbell,
  Briefcase,
  BarChart3,
  Settings,
  PhoneCall,
  Wallet,
} from 'lucide-react';
import type { AppNavSection } from '@/components/layout/AppSidebar';
import type { AnalyticsLevel, FeatureKey } from '@/constants/planFeatures';
import type { PermissionKey } from '@/constants/staffPermissions';

export const GYM_ADMIN_NAV: AppNavSection[] = [
  { items: [{ label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard }] },
  {
    items: [
      { label: 'Check-in', href: '/attendance', icon: CheckCircle2 },
      { label: 'Members', href: '/members', icon: Users },
      { label: 'Enquiries', href: '/enquiries', icon: PhoneCall },
      { label: 'Payments', href: '/payments', icon: ReceiptIndianRupee },
      { label: 'Membership Plans', href: '/memberships', icon: CreditCard }
    ],
  },
  {
    items: [
      { label: 'Trainers', href: '/trainers', icon: Dumbbell },
      { label: 'Staff', href: '/staff', icon: Briefcase },
    ],
  },
  {
    items: [
      { label: 'Analytics', href: '/reports', icon: BarChart3 },
      { label: 'Expenses', href: '/expenses', icon: Wallet },
      { label: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];

export const GYM_ADMIN_BOTTOM_NAV = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Members', href: '/members', icon: Users },
  { label: 'Check-in', href: '/attendance', icon: CheckCircle2 },
  { label: 'Payments', href: '/payments', icon: ReceiptIndianRupee },
];

/** What each page needs from the gym's plan (pages not listed are always shown). */
export const GYM_ROUTE_REQUIREMENTS: Record<string, { feature?: FeatureKey; analytics?: AnalyticsLevel }> = {
  '/members': { feature: 'member_management' },
  '/memberships': { feature: 'membership_management' },
  '/attendance': { feature: 'attendance_front_desk' },
  '/payments': { feature: 'payments' },
  '/trainers': { feature: 'trainers' },
  '/reports': { analytics: 'basic' },
};

export function isGymAdminRouteActive(pathname: string | null, href: string) {
  const current = (pathname || '/dashboard').replace(/\/$/, '') || '/dashboard';
  const target = href.replace(/\/$/, '');
  if (target === '/dashboard') return current === '/dashboard';
  return current === target || current.startsWith(target + '/');
}

/** Pages only the gym owner can open. */
export const OWNER_ONLY_ROUTES = ['/expenses', '/staff', '/members/import'];

/** Staff permission each page needs (owner always has all). */
export const ROUTE_PERMISSIONS: Record<string, PermissionKey> = {
  '/attendance': 'checkin',
  '/members': 'members.view',
  '/enquiries': 'enquiries',
  '/payments': 'payments.collect',
  '/memberships': 'plans.view',
  '/trainers': 'trainers.view',
  '/reports': 'reports.view',
};

/** The most specific menu route that a path belongs to. */
const baseRoute = (path: string, routes: string[]) => routes.filter((r) => path === r || path.startsWith(r + '/')).sort((a, b) => b.length - a.length)[0];

/**
 * Can this person open this page? `perm` is from usePermissions (null while loading).
 * Owner: everything. While loading, non-owners only get pages that need nothing.
 */
export function routeAllowed(path: string, role: string | null, perm: { ready: boolean; can: (k: PermissionKey) => boolean }) {
  if (role !== 'RECEPTIONIST' && role !== 'TRAINER') return true; // owner sees everything
  const owner = baseRoute(path, OWNER_ONLY_ROUTES);
  if (owner) return false;
  const r = baseRoute(path, Object.keys(ROUTE_PERMISSIONS));
  if (!r) return true;
  return perm.ready ? perm.can(ROUTE_PERMISSIONS[r]) : false;
}
