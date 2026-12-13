'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { AnimatedTitle } from '@/components/trainer/TrainerKit';

export { Stagger, Rise, Card, Section, Empty, RowSkeleton, AnimatedTitle } from '@/components/trainer/TrainerKit';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Member page title: words rise in, subtitle fades after. */
export function MHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 pt-1">
      <div className="min-w-0">
        <h1 className="m-0 text-[27px] leading-tight font-bold tracking-[-0.03em] text-gyment-text">
          <AnimatedTitle text={title} />
        </h1>
        {subtitle && (
          <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.25 }} className="m-0 mt-0.5 text-[13.5px] text-gyment-muted">
            {subtitle}
          </motion.p>
        )}
      </div>
      {action}
    </div>
  );
}

export const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
export const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00+05:30` : iso).toLocaleDateString('en-IN', { ...opts, timeZone: 'Asia/Kolkata' });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 h-12 px-5 rounded-2xl bg-primary hover:bg-primary-dark !text-white text-[15px] font-semibold cursor-pointer active:scale-[0.98] transition-[transform,background-color] shadow-[0_12px_26px_-14px_rgba(31,137,84,0.9)] disabled:opacity-60';
export const btnSoft = 'inline-flex items-center justify-center gap-2 h-11 px-4 rounded-2xl bg-primary/10 hover:bg-primary/15 text-primary-dark dark:text-primary text-[14px] font-semibold cursor-pointer active:scale-[0.98] transition';
export const pinInput =
  'w-full h-14 rounded-2xl border bg-white/80 dark:bg-white/[0.04] border-gyment-text/10 text-center text-[24px] tracking-[0.5em] font-semibold text-gyment-text outline-none focus:border-primary focus:shadow-[0_0_0_4px_rgba(47,174,104,0.14)] transition';
