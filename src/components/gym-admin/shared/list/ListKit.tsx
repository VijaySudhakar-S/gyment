'use client';

import React from 'react';
import { Dropdown, Pagination, Tooltip } from 'antd';
import { motion } from 'framer-motion';
import { MoreHorizontal } from 'lucide-react';
import { initials2 } from '@/lib/formatters';
import type { RowAction, ListPaginationProps } from '@/types/listUi';

const AVATAR_TONES = ['bg-primary/12 text-primary-dark', 'bg-sky-100 text-sky-700', 'bg-violet-100 text-violet-700', 'bg-amber-100 text-amber-700', 'bg-rose-100 text-rose-700'];
const toneFor = (s: string) => AVATAR_TONES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TONES.length];

/** Avatar + name + small second line. */
export function PersonCell({ name, sub, badge }: { name: string; sub?: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <span className={`w-10 h-10 rounded-full flex items-center justify-center text-[13px] font-semibold shrink-0 ${toneFor(name)} dark:bg-white/10 dark:text-white`}>{initials2(name, '?')}</span>
      <div className="min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[14px] font-semibold text-gyment-text truncate">{name}</span>
          {badge}
        </div>
        {sub && <div className="text-[12.5px] text-gyment-muted truncate">{sub}</div>}
      </div>
    </div>
  );
}

export function Chip({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap ${className}`}>{children}</span>;
}

export function StatusDot({ label, dot, text }: { label: string; dot: string; text: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${text}`}>
      <span className={`w-2 h-2 rounded-full ${dot}`} /> {label}
    </span>
  );
}

/** One visible primary action + the rest in a ⋯ menu. */
export function RowActions({ primary, more }: { primary?: RowAction; more: RowAction[] }) {
  return (
    <div className="flex items-center justify-end gap-1.5">
      {primary && (
        <Tooltip title={primary.disabled ? primary.reason : undefined}>
          <button
            type="button"
            disabled={primary.disabled}
            onClick={primary.onClick}
            className="h-8 px-3.5 rounded-full border border-primary/20 text-[12.5px] font-semibold text-gyment-text hover:border-primary/50 hover:bg-primary/4 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {primary.label}
          </button>
        </Tooltip>
      )}
      {more.length > 0 && (
        <Dropdown
          trigger={['click']}
          placement="bottomRight"
          menu={{
            items: more.map((a) => ({
              key: a.key,
              danger: a.danger,
              disabled: a.disabled,
              icon: a.icon,
              label: a.disabled && a.reason ? <Tooltip title={a.reason} placement="left">{a.label}</Tooltip> : a.label,
              onClick: () => a.onClick(),
            })),
          }}
        >
          <button type="button" aria-label="More actions" className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-primary/10 cursor-pointer">
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </Dropdown>
      )}
    </div>
  );
}

export function ListPagination({ page, pageSize, total, noun, onChange, sizes = [10, 20, 50] }: ListPaginationProps & { sizes?: number[] }) {
  if (!total) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-primary/10">
      <span className="text-[12.5px] text-gyment-muted">
        Showing {from}–{to} of {total} {noun}
      </span>
      <Pagination size="small" current={page} pageSize={pageSize} total={total} showSizeChanger pageSizeOptions={sizes} onChange={onChange} />
    </div>
  );
}

/** Loading placeholder rows. */
export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-primary/10">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 sm:px-5 py-4 animate-pulse">
          <span className="w-10 h-10 rounded-full bg-primary/10" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-40 rounded bg-primary/10" />
            <div className="h-3 w-64 max-w-full rounded bg-primary/[0.06]" />
          </div>
          <div className="hidden md:block h-3 w-24 rounded bg-primary/[0.06]" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: React.ElementType; title: string; body: string; action?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="py-16 px-6 text-center">
      <span className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 text-primary-dark dark:text-primary flex items-center justify-center">
        <Icon className="w-6 h-6" />
      </span>
      <div className="mt-3 text-[15px] font-semibold text-gyment-text">{title}</div>
      <div className="mt-1 text-[13px] text-gyment-muted max-w-[420px] mx-auto">{body}</div>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </motion.div>
  );
}

/** Row enter animation (use on <motion.div> rows). */
export const rowMotion = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, x: -12 },
  transition: { duration: 0.25 },
} as const;

/** Green pill button — same look as the Super Admin "Add gym" button (icon spins on hover). */
export function PillButton({ children, icon: Icon, onClick, variant = 'primary' }: { children: React.ReactNode; icon?: React.ElementType; onClick: () => void; variant?: 'primary' | 'ghost' }) {
  const cls =
    variant === 'primary'
      ? 'bg-primary hover:bg-primary-dark text-white shadow-[0_6px_16px_rgba(47,174,104,0.25)]'
      : 'g-glass border text-gyment-text hover:border-primary/40';
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      className={`group inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full text-[13.5px] font-semibold cursor-pointer transition-colors ${cls}`}
    >
      {Icon && <Icon className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />}
      {children}
    </motion.button>
  );
}
