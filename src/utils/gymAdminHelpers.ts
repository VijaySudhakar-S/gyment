import {
  GymentPlanTier,
  GymentPlanConfig,
  GymFeatureName,
  GymMemberStatus,
  GymMemberPaymentStatus,
} from '@/types/gymAdmin';
import { FEATURES_CONFIG, FEATURE_LABELS } from '@/data/plans';

export const ALL_GYM_FEATURES: GymFeatureName[] = FEATURES_CONFIG.map((f) => f.key);

/** Kept for existing callers: feature names are now the registry keys. */
export const FEATURE_NAME_TO_KEY: Record<GymFeatureName, string> = Object.fromEntries(
  FEATURES_CONFIG.map((f) => [f.key, f.key])
) as Record<GymFeatureName, string>;

/** Display label for a feature key. */
export const featureLabel = (key: string) => FEATURE_LABELS[key] || key;

/** Deny by default: a feature is available only if the plan explicitly enables it. */
export function hasPlanFeature(
  _planTier: GymentPlanTier,
  feature: GymFeatureName,
  dynamicFeatures?: Record<string, boolean> | null
): boolean {
  return Boolean(dynamicFeatures && dynamicFeatures[feature]);
}

export function fmtRs(amount?: number | null): string {
  if (amount === undefined || amount === null || isNaN(amount)) return '₹0';
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

export function getInitials(name?: string | null): string {
  if (!name) return '—';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatRemainingDays(days?: number | null): { text: string; isOverdue: boolean } {
  if (days === undefined || days === null) {
    return { text: 'No Active Plan', isOverdue: false };
  }
  if (days < 0) {
    return { text: `Overdue by ${Math.abs(days)} days`, isOverdue: true };
  }
  if (days === 0) {
    return { text: 'Expires Today', isOverdue: false };
  }
  if (days === 1) {
    return { text: 'Expires Tomorrow', isOverdue: false };
  }
  return { text: `${days} days left`, isOverdue: false };
}

export function getStatusBadgeClasses(status: GymMemberStatus | string): {
  bg: string;
  text: string;
  label: string;
} {
  switch (status) {
    case 'Active':
      return {
        bg: 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50',
        text: 'text-emerald-700 dark:text-emerald-400',
        label: 'Active',
      };
    case 'Expiring Soon':
      return {
        bg: 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50',
        text: 'text-amber-700 dark:text-amber-400',
        label: 'Expiring Soon',
      };
    case 'Expired':
      return {
        bg: 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50',
        text: 'text-rose-700 dark:text-rose-400',
        label: 'Expired',
      };
    default:
      return {
        bg: 'bg-stone-100 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700',
        text: 'text-stone-600 dark:text-stone-400',
        label: status || 'Inactive',
      };
  }
}

export function getPaymentBadgeClasses(status: GymMemberPaymentStatus | string): {
  bg: string;
  text: string;
  label: string;
} {
  if (status === 'Paid') {
    return {
      bg: 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50',
      text: 'text-emerald-700 dark:text-emerald-400',
      label: 'Paid',
    };
  }
  return {
    bg: 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50',
    text: 'text-rose-700 dark:text-rose-400',
    label: status === 'Overdue' ? 'Overdue' : 'Pending',
  };
}
