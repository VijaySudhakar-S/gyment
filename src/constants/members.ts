/** Labels, colours and presets for Membership Plans and Members. */
import type { GenderKey, MemberPayMethod, MemberStateKey } from '@/types/memberships';

export const MEMBER_STATE_META: Record<MemberStateKey, { label: string; dot: string; text: string; chip: string }> = {
  active: { label: 'Active', dot: 'bg-primary', text: 'text-primary-dark dark:text-primary', chip: 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary' },
  expiring: { label: 'Expiring soon', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300', chip: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' },
  expired: { label: 'Expired', dot: 'bg-red-500', text: 'text-red-600 dark:text-red-300', chip: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300' },
  no_plan: { label: 'No plan', dot: 'bg-stone-400', text: 'text-gyment-muted', chip: 'bg-stone-100 text-stone-600 dark:bg-white/[0.06] dark:text-stone-300' },
  frozen: { label: 'Frozen', dot: 'bg-sky-500', text: 'text-sky-700 dark:text-sky-300', chip: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300' },
  inactive: { label: 'Inactive', dot: 'bg-red-500', text: 'text-red-600 dark:text-red-300', chip: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300' },
};

export const GENDER_OPTIONS: { value: GenderKey; label: string }[] = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
];

export const PAY_METHODS: { value: MemberPayMethod; label: string; needsRef: boolean }[] = [
  { value: 'CASH', label: 'Cash', needsRef: false },
  { value: 'UPI', label: 'UPI', needsRef: true },
  { value: 'CARD', label: 'Card', needsRef: false },
  { value: 'BANK_TRANSFER', label: 'Bank', needsRef: true },
];

/** Quick duration picks in the plan form */
export const DURATION_PRESETS = [
  { months: 1, label: '1 month' },
  { months: 3, label: '3 months' },
  { months: 6, label: '6 months' },
  { months: 12, label: '1 year' },
];

export const durationLabel = (m: number) => (m === 12 ? '1 year' : m === 24 ? '2 years' : m % 12 === 0 ? `${m / 12} years` : `${m} month${m === 1 ? '' : 's'}`);
export const perMonth = (price: number, months: number) => Math.round(price / Math.max(1, months));

export const FEATURE_SUGGESTIONS = ['Gym floor access', 'Locker', 'Personal trainer', 'Diet plan', 'Steam & sauna', 'Group classes', 'Free T-shirt', 'Body composition check'];
