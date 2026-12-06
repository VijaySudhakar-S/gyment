'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { dashItem } from '@/components/shared/DashboardKit';
import type { NowItem } from '@/types/superAdminUi';
import { InfoTip } from '@/components/super-admin/analytics/Indicators';

/** Section heading that sits outside cards, with an optional right-side control. */
export function SectionHead({ title, hint, right }: { title: string; hint?: string; right?: React.ReactNode }) {
  return (
    <motion.div variants={dashItem} className="relative z-30 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pt-2">
      <div>
        <h2 className="m-0 text-[16px] font-semibold text-gyment-text">{title}</h2>
        {hint && <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">{hint}</p>}
      </div>
      {right}
    </motion.div>
  );
}

/** One card, 3–4 big readable numbers with a one-line caption each. */
export function NowPanel({ items }: { items: NowItem[] }) {
  return (
    <motion.section variants={dashItem} className="g-card p-0 overflow-hidden">
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${items.length === 4 ? 'xl:grid-cols-4' : 'lg:grid-cols-3'} divide-y sm:divide-y-0 divide-primary/10`}>
        {items.map((it, i) => (
          <div key={it.label} className={`p-5 sm:p-6 min-w-0 ${i > 0 ? 'sm:border-l border-primary/10' : ''}`}>
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-gyment-muted">
              {it.label} {it.info && <InfoTip text={it.info} />}
            </div>
            <div className={`mt-1.5 text-[28px] font-semibold tracking-tight leading-tight tabular-nums truncate ${it.tone === 'danger' ? 'text-danger' : it.tone === 'good' ? 'text-primary-dark dark:text-primary' : 'text-gyment-text'}`}>{it.value}</div>
            {it.caption && <div className="mt-1 text-[12.5px] text-gyment-muted">{it.caption}</div>}
          </div>
        ))}
      </div>
    </motion.section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="py-8 text-center text-[13px] text-gyment-muted">{children}</div>;
}

/** Horizontal share bar list (methods, plans, cities). */
export function ShareBars({ rows, format }: { rows: { label: string; value: number }[]; format: (n: number) => string }) {
  const total = rows.reduce((a, r) => a + r.value, 0) || 1;
  return (
    <ul className="m-0 p-0 list-none space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="text-gyment-text truncate">{r.label}</span>
            <span className="tabular-nums text-gyment-text">
              {format(r.value)} <span className="text-[11.5px] text-gyment-muted">{Math.round((r.value / total) * 100)}%</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-primary/10 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${(r.value / total) * 100}%` }}
              transition={{ duration: 0.6, delay: i * 0.05 }}
              className="h-full rounded-full bg-[linear-gradient(90deg,#35c477,#1f8954)]"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Small pill tabs inside a panel. */
export function PanelTabs<T extends string>({ id, value, onChange, tabs }: { id: string; value: T; onChange: (v: T) => void; tabs: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex p-0.5 rounded-full bg-primary/[0.07] mb-3">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            onClick={() => onChange(t.value)}
            className={`relative h-7 px-3 rounded-full whitespace-nowrap shrink-0 text-[12px] font-semibold cursor-pointer transition-colors ${active ? 'text-gyment-text' : 'text-gyment-muted hover:text-gyment-text'}`}
          >
            {active && <motion.span layoutId={`${id}-tab`} transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-full bg-white dark:bg-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.06)]" />}
            <span className="relative">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
