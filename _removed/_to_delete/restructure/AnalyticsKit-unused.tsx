'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { Compared, RangeParams, RangeInfo } from '@/types/analytics';
import { dashItem } from '@/components/shared/DashboardKit';

export function KpiCard({
  label,
  value,
  previous,
  compared,
  icon: Icon,
  tone = 'green',
  goodWhenUp = true,
  points = false,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  previous?: React.ReactNode;
  compared?: Pick<Compared<number | null>, 'change' | 'previous'>;
  icon: React.ElementType;
  tone?: 'green' | 'amber' | 'red' | 'blue' | 'neutral';
  goodWhenUp?: boolean;
  points?: boolean;
  hint?: React.ReactNode;
}) {
  const toneCls = {
    green: 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
    red: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300',
    blue: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
    neutral: 'bg-gyment-bg text-gyment-text dark:bg-white/[0.06] dark:text-white',
  }[tone];
  return (
    <motion.div variants={dashItem} className="g-card p-4 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${toneCls}`}>
          <Icon className="w-[17px] h-[17px]" />
        </span>
        {compared && <Delta c={compared} goodWhenUp={goodWhenUp} points={points} />}
      </div>
      <div className="mt-3 text-[24px] font-semibold leading-none tracking-tight text-gyment-text tabular-nums truncate">{value}</div>
      <div className="mt-1.5 text-[12.5px] font-medium text-gyment-text/80 truncate">{label}</div>
      {(previous !== undefined || hint) && (
        <div className="mt-1 text-[11.5px] text-gyment-muted truncate">
          {previous !== undefined && compared?.previous !== null && compared?.previous !== undefined ? <>was {previous}</> : hint}
        </div>
      )}
    </motion.div>
  );
}

export function Section({ title, subtitle, right, children, className = '' }: { title: string; subtitle?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <motion.section variants={dashItem} className={`g-card p-4 sm:p-5 min-w-0 ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h3 className="m-0 text-[14.5px] font-semibold text-gyment-text">{title}</h3>
          {subtitle && <p className="m-0 mt-0.5 text-[12px] text-gyment-muted">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </motion.section>
  );
}

/** "vs Nov 2026 (1–5)" line under the filter. */
export function ComparingLine({ range }: { range: RangeInfo | null }) {
  if (!range) return null;
  return (
    <p className="m-0 text-[12.5px] text-gyment-muted">
      Showing <b className="text-gyment-text font-semibold">{range.current.label}</b>
      {range.previous ? (
        <>
          {' '}compared with <b className="text-gyment-text font-semibold">{range.previous.label}</b>
        </>
      ) : (
        ' — no comparison for lifetime'
      )}
    </p>
  );
}

/** Plain label / value line with an optional change chip — used instead of extra cards. */
export function StatLine({ label, value, note, delta }: { label: string; value: React.ReactNode; note?: React.ReactNode; delta?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="text-[13.5px] text-gyment-text">{label}</div>
        {note && <div className="text-[12px] text-gyment-muted">{note}</div>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {delta}
        <span className="text-[15px] font-semibold text-gyment-text tabular-nums">{value}</span>
      </div>
    </div>
  );
}

/** One-line "right now" strip: label · value pairs separated by dividers. */
export function TodayStrip({ items }: { items: { label: string; value: React.ReactNode; tone?: 'danger' | 'muted' }[] }) {
  return (
    <motion.div variants={dashItem} className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px]">
      <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-gyment-muted">Today</span>
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-baseline gap-1.5">
          <span className="text-gyment-muted">{it.label}</span>
          <span className={`font-semibold tabular-nums ${it.tone === 'danger' ? 'text-danger' : 'text-gyment-text'}`}>{it.value}</span>
        </span>
      ))}
    </motion.div>
  );
}

export const usePeriodParams = (initial: RangeParams = { range: 'THIS_MONTH' }) => React.useState<RangeParams>(initial);

/** ▲ 12% / ▼ 8% chip. `goodWhenUp=false` for things like churn. `points` shows a pp difference (rates). */
export function Delta({ c, goodWhenUp = true, points = false }: { c: Pick<Compared<number | null>, 'change' | 'previous'>; goodWhenUp?: boolean; points?: boolean }) {
  if (c.previous === null || c.previous === undefined) return null;
  if (c.change === null) {
    return <span className="inline-flex items-center h-5 px-1.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">new</span>;
  }
  const flat = Math.abs(c.change) < 0.05;
  const up = c.change > 0;
  const good = flat ? null : up === goodWhenUp;
  const cls = flat
    ? 'bg-stone-100 text-stone-600 dark:bg-white/[0.06] dark:text-stone-300'
    : good
      ? 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary'
      : 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300';
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums ${cls}`}>
      <Icon className="w-3 h-3" />
      {flat ? '0' : `${Math.abs(c.change)}${points ? ' pts' : '%'}`}
    </span>
  );
}
