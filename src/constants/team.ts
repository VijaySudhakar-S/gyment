/** Labels and colours for the gym-admin Team pages (Staff + Trainers). */
import type { AccountStatus, StaffRoleKey, TrainerStatusKey } from '@/types/team';

export const PAGE_SIZES = [10, 20, 50] as const;
export const SEARCH_DEBOUNCE_MS = 350;

export const STAFF_ROLE_META: Record<StaffRoleKey, { label: string; hint: string; tone: string }> = {
  GYM_ADMIN: { label: 'Admin', hint: 'Full access, including staff, plans and settings.', tone: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300' },
  RECEPTIONIST: { label: 'Front desk', hint: 'Members, check-ins and payments. No settings or staff.', tone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300' },
};

export const ACCOUNT_STATUS_META: Record<AccountStatus, { label: string; dot: string; text: string }> = {
  ACTIVE: { label: 'Active', dot: 'bg-primary', text: 'text-primary-dark dark:text-primary' },
  INACTIVE: { label: 'Disabled', dot: 'bg-stone-400', text: 'text-gyment-muted' },
};

export const TRAINER_STATUS_META: Record<TrainerStatusKey, { label: string; dot: string; text: string; hint: string }> = {
  ACTIVE: { label: 'Active', dot: 'bg-primary', text: 'text-primary-dark dark:text-primary', hint: 'Can sign in and take members.' },
  ON_LEAVE: { label: 'On leave', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300', hint: 'Can still sign in; shown as on leave.' },
  INACTIVE: { label: 'Inactive', dot: 'bg-stone-400', text: 'text-gyment-muted', hint: 'Cannot sign in. Doesn’t count toward your plan limit.' },
};

export const SPECIALIZATIONS = ['Strength', 'Weight loss', 'CrossFit', 'Bodybuilding', 'Personal training'];
