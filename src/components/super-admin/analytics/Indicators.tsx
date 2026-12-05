'use client';

import React from 'react';
import { Tooltip as AntTooltip } from 'antd';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import type { BadgeTone } from '@/types/superAdminUi';

export const BADGE: Record<BadgeTone, string> = {
  red: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  blue: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  green: 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary',
  gray: 'bg-stone-100 text-stone-600 dark:bg-white/[0.06] dark:text-stone-300',
};

export function Badge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap ${BADGE[tone]}`}>{children}</span>;
}

/** Small ⓘ with a plain-language explanation on hover / tap. */
export function InfoTip({ text }: { text: string }) {
  return (
    <AntTooltip title={text} placement="top">
      <span tabIndex={0} aria-label={text} className="inline-flex text-gyment-muted/70 hover:text-gyment-text cursor-help align-middle">
        <Info className="w-3.5 h-3.5" />
      </span>
    </AntTooltip>
  );
}

/** Plain-words comparison: "▲ ₹2,000 more than Nov 2026 (₹1,000)". */
export function CompareText({ cur, prev, label, fmt, goodWhenUp = true, unit = '' }: { cur: number; prev: number | null | undefined; label?: string; fmt: (n: number) => string; goodWhenUp?: boolean; unit?: string }) {
  if (prev === null || prev === undefined || !label) return null;
  const diff = cur - prev;
  if (Math.abs(diff) < 1e-9) return <span className="text-gyment-muted">Same as {label}</span>;
  const up = diff > 0;
  const good = up === goodWhenUp;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={`inline-flex items-center gap-0.5 font-semibold ${good ? 'text-primary-dark dark:text-primary' : 'text-danger'}`}>
        <Icon className="w-3.5 h-3.5" />
        {fmt(Math.abs(diff))}
        {unit} {up ? 'more' : 'less'}
      </span>
      <span className="text-gyment-muted">
        than {label} ({fmt(prev)}
        {unit})
      </span>
    </span>
  );
}

/** Thin progress bar with label. */
export function Meter({ value, tone = 'green' }: { value: number | null | undefined; tone?: 'green' | 'red' | 'amber' }) {
  const v = Math.max(0, Math.min(100, value ?? 0));
  const bar = tone === 'red' ? 'bg-red-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-[linear-gradient(90deg,#35c477,#1f8954)]';
  return (
    <div className="h-2 rounded-full bg-primary/10 overflow-hidden">
      <motion.div initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ duration: 0.6 }} className={`h-full rounded-full ${bar}`} />
    </div>
  );
}
