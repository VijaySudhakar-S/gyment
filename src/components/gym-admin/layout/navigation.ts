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

export const GYM_ADMIN_NAV: AppNavSection[] = [
  { items: [{ label: 'Dashboard', href: '/gym-admin', icon: LayoutDashboard }] },
  {
    items: [
      { label: 'Check-in', href: '/gym-admin/attendance', icon: CheckCircle2 },
      { label: 'Members', href: '/gym-admin/members', icon: Users },
      { label: 'Enquiries', href: '/gym-admin/enquiries', icon: PhoneCall },
      { label: 'Payments', href: '/gym-admin/payments', icon: ReceiptIndianRupee },
      { label: 'Membership Plans', href: '/gym-admin/memberships', icon: CreditCard }
    ],
  },
  {
    items: [
      { label: 'Trainers', href: '/gym-admin/trainers', icon: Dumbbell },
      { label: 'Staff', href: '/gym-admin/staff', icon: Briefcase },
    ],
  },
  {
    items: [
      { label: 'Analytics', href: '/gym-admin/reports', icon: BarChart3 },
      { label: 'Expenses', href: '/gym-admin/expenses', icon: Wallet },
      { label: 'Settings', href: '/gym-admin/settings', icon: Settings },
    ],
  },
];

export const GYM_ADMIN_BOTTOM_NAV = [
  { label: 'Home', href: '/gym-admin', icon: LayoutDashboard },
  { label: 'Members', href: '/gym-admin/members', icon: Users },
  { label: 'Check-in', href: '/gym-admin/attendance', icon: CheckCircle2 },
  { label: 'Payments', href: '/gym-admin/payments', icon: ReceiptIndianRupee },
];

/** What each page needs from the gym's plan (pages not listed are always shown). */
export const GYM_ROUTE_REQUIREMENTS: Record<string, { feature?: FeatureKey; analytics?: AnalyticsLevel }> = {
  '/gym-admin/members': { feature: 'member_management' },
  '/gym-admin/memberships': { feature: 'membership_management' },
  '/gym-admin/attendance': { feature: 'attendance_front_desk' },
  '/gym-admin/payments': { feature: 'payments' },
  '/gym-admin/trainers': { feature: 'trainers' },
  '/gym-admin/reports': { analytics: 'basic' },
};

export function isGymAdminRouteActive(pathname: string | null, href: string) {
  const current = (pathname || '/gym-admin').replace(/\/$/, '') || '/gym-admin';
  const target = href.replace(/\/$/, '');
  if (target === '/gym-admin') return current === '/gym-admin';
  return current === target || current.startsWith(target + '/');
}

/** Pages only the gym owner sees in the menu. */
export const OWNER_ONLY_ROUTES = ['/gym-admin/expenses'];
