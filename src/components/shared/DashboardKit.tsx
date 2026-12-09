'use client';

import React from 'react';
import Link from 'next/link';
import { motion, type Variants } from 'framer-motion';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1] as const;

export const dashStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } },
};
export const dashItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

interface DashCardProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Small round link button in the header (e.g. to the full page) */
  href?: string;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Set false for edge-to-edge content such as tables */
  padded?: boolean;
  children: React.ReactNode;
}

export function DashCard({
  title,
  subtitle,
  href,
  action,
  className = '',
  bodyClassName = '',
  padded = true,
  children,
}: DashCardProps) {
  const hasHeader = title || action || href;
  return (
    <motion.section variants={dashItem} className={`g-card flex flex-col min-w-0 ${className}`}>
      {hasHeader && (
        <div className={`flex items-start justify-between gap-3 px-5 sm:px-6 pt-5 ${padded ? '' : 'pb-4'}`}>
          <div className="min-w-0">
            {title && (
              <h3 className="m-0 text-[15.5px] font-semibold tracking-[-0.01em] text-gyment-text dark:text-white truncate">
                {title}
              </h3>
            )}
            {subtitle && <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {action}
            {href && (
              <Link
                href={href}
                aria-label="Open"
                className="group w-9 h-9 rounded-full border border-gyment-border dark:border-white/10 flex items-center justify-center text-gyment-text dark:text-white transition-all duration-200 hover:bg-primary hover:border-primary hover:text-[#0B2416]"
              >
                <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:rotate-45" />
              </Link>
            )}
          </div>
        </div>
      )}
      <div className={`flex-1 min-w-0 ${padded ? 'px-5 sm:px-6 pb-5 sm:pb-6 pt-4' : ''} ${bodyClassName}`}>{children}</div>
    </motion.section>
  );
}

/* ------------------------------------------------------------------ */
/* Metric tile                                                         */
/* ------------------------------------------------------------------ */

const TONES = {
  green: { icon: 'bg-primary-light text-primary-dark', dot: 'bg-primary' },
  amber: { icon: 'bg-warning-light text-warning', dot: 'bg-warning' },
  red: { icon: 'bg-danger-light text-danger', dot: 'bg-danger' },
  blue: { icon: 'bg-info-light text-info', dot: 'bg-info' },
  neutral: { icon: 'bg-gyment-bg text-gyment-text dark:bg-white/[0.06] dark:text-white', dot: 'bg-gyment-muted' },
} as const;

export type MetricTone = keyof typeof TONES;

interface MetricTileProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: MetricTone;
  href?: string;
}

export function MetricTile({ label, value, hint, icon: Icon, tone = 'neutral', href }: MetricTileProps) {
  const t = TONES[tone];
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className={`w-10 h-10 rounded-[14px] flex items-center justify-center ${t.icon}`}>
          <Icon className="w-[18px] h-[18px]" strokeWidth={2.1} />
        </span>
        {href && (
          <ArrowUpRight className="w-4 h-4 text-gyment-muted opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" />
        )}
      </div>
      <div className="mt-4 text-[26px] sm:text-[28px] font-semibold leading-none tracking-[-0.03em] text-gyment-text dark:text-white tabular-nums">
        {value}
      </div>
      <div className="mt-2 text-[13px] font-medium text-gyment-text/80 dark:text-white/80 truncate">{label}</div>
      {hint && (
        <div className="mt-1 flex items-center gap-1.5 text-[11.5px] text-gyment-muted truncate">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${t.dot}`} />
          <span className="truncate">{hint}</span>
        </div>
      )}
    </>
  );

  const cls = 'group g-card g-card-hover block h-full p-4 sm:p-5 min-w-0';
  return (
    <motion.div variants={dashItem} className="h-full">
      {href ? (
        <Link href={href} className={cls}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </motion.div>
  );
}

export function MetricTileSkeleton() {
  return (
    <div className="g-card p-4 sm:p-5 animate-pulse">
      <div className="w-10 h-10 rounded-[14px] bg-black/[0.06] dark:bg-white/[0.08]" />
      <div className="mt-4 h-7 w-16 rounded-lg bg-black/[0.06] dark:bg-white/[0.08]" />
      <div className="mt-2.5 h-3 w-24 rounded bg-black/[0.06] dark:bg-white/[0.08]" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero panel (animated brand gradient — same as login)                */
/* ------------------------------------------------------------------ */

interface HeroPanelProps {
  eyebrow: string;
  value: React.ReactNode;
  caption?: React.ReactNode;
  stats: { label: string; value: React.ReactNode }[];
  cta?: { label: string; href: string };
  className?: string;
  loading?: boolean;
}

export function HeroPanel({ eyebrow, value, caption, stats, cta, className = '', loading }: HeroPanelProps) {
  return (
    <motion.section
      variants={dashItem}
      className={`auth-panel-gradient relative isolate overflow-hidden rounded-[26px] text-white p-6 sm:p-7 flex flex-col min-h-[260px] shadow-[0_24px_50px_-28px_rgba(15,74,44,0.9)] ${className}`}
    >
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="auth-blob auth-blob-a w-[55%] aspect-square -top-[25%] -left-[10%] bg-[#4ade80]/35" />
        <div className="auth-blob auth-blob-c w-[60%] aspect-square -bottom-[35%] right-[-10%] bg-[#065f46]/60" />
        <div className="auth-dots absolute inset-0" />
      </div>

      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/80 bg-white/10 border border-white/15 backdrop-blur-sm rounded-full px-3 py-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#86efac] shadow-[0_0_8px_#86efac]" />
          {eyebrow}
        </span>
        {cta && (
          <Link
            href={cta.href}
            className="group inline-flex items-center gap-1.5 rounded-full bg-[#ffffff] text-[#0B2416] text-[12.5px] font-bold pl-3.5 pr-1.5 py-1.5 transition-opacity duration-200 hover:opacity-90"
          >
            {cta.label}
            <span className="w-6 h-6 rounded-full bg-[#0B2416] text-white flex items-center justify-center">
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-45" />
            </span>
          </Link>
        )}
      </div>

      <div className="mt-6 sm:mt-8">
        {loading ? (
          <div className="h-12 w-48 rounded-xl bg-white/15 animate-pulse" />
        ) : (
          <div className="text-[40px] sm:text-[48px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{value}</div>
        )}
        {caption && <div className="mt-2.5 text-[13.5px] text-white/70">{caption}</div>}
      </div>

      <div className="mt-auto pt-6 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-sm px-3 py-2.5">
            <div className="text-[15px] sm:text-[17px] font-semibold tabular-nums truncate">
              {loading ? <span className="inline-block h-4 w-12 rounded bg-white/20 animate-pulse" /> : s.value}
            </div>
            <div className="text-[11px] text-white/60 truncate mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>
    </motion.section>
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function todayLabel(date = new Date()) {
  return date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}
