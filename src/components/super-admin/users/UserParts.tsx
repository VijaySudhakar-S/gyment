'use client';

import { initials } from '@/lib/formatters';
import { UserItem } from '@/lib/api/superadmin/users.api';

export const ROLE_META: Record<string, { label: string; cls: string }> = {
  SUPER_ADMIN: { label: 'Super Admin', cls: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  GYM_ADMIN: { label: 'Gym Admin', cls: 'bg-primary-light text-primary-dark' },
  RECEPTIONIST: { label: 'Receptionist', cls: 'bg-info-light text-info' },
  TRAINER: { label: 'Trainer', cls: 'bg-warning-light text-warning' },
  UNASSIGNED: { label: 'No gym', cls: 'bg-gyment-bg text-gyment-muted dark:bg-white/[0.06]' },
};

export const STATUS_META: Record<string, { label: string; dot: string; text: string }> = {
  ACTIVE: { label: 'Active', dot: 'bg-primary', text: 'text-primary-dark' },
  INACTIVE: { label: 'Inactive', dot: 'bg-stone-400', text: 'text-gyment-muted' },
  SUSPENDED: { label: 'Suspended', dot: 'bg-danger', text: 'text-danger' },
};

export const roleMeta = (role: string) =>
  ROLE_META[role] || { label: role.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), cls: 'bg-gyment-bg text-gyment-text' };

export const statusMeta = (status: string) => STATUS_META[status] || STATUS_META.INACTIVE;

export function RolePill({ role }: { role: string }) {
  const m = roleMeta(role);
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap ${m.cls}`}>{m.label}</span>;
}

export function StatusLabel({ status }: { status: string }) {
  const m = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold whitespace-nowrap ${m.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

export function Avatar({ user, size = 'md' }: { user: UserItem; size?: 'md' | 'lg' }) {
  const isSuper = user.userType === 'SUPER_ADMIN';
  return (
    <span
      className={`${size === 'lg' ? 'w-11 h-11 text-[13px]' : 'w-10 h-10 text-[12px]'} shrink-0 rounded-full flex items-center justify-center font-bold ${
        isSuper ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' : 'bg-primary-light text-primary-dark'
      }`}
    >
      {initials(user.name)}
    </span>
  );
}
