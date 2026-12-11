'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { motion, type Variants } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import type { MembershipState, TrainerMemberLite } from '@/types/trainer';

/* ───────── motion ───────── */

const EASE = [0.22, 1, 0.36, 1] as const;
export const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.045, delayChildren: 0.04 } } };
export const rise: Variants = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } };

/** Page body: children fade and rise one after another. */
export function Stagger({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  );
}
export function Rise({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div variants={rise} className={className}>
      {children}
    </motion.div>
  );
}

/* ───────── layout pieces ───────── */

/** Title that rises in word by word when the page opens. */
export function AnimatedTitle({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  const words = text.split(' ');
  return (
    <span className={`inline-flex flex-wrap gap-x-[0.28em] ${className}`} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] -mb-[0.08em]" aria-hidden>
          <motion.span className="inline-block" initial={{ y: '105%', opacity: 0 }} animate={{ y: '0%', opacity: 1 }} transition={{ duration: 0.6, ease: EASE, delay: delay + i * 0.07 }}>
            {w}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/**
 * Page title: in the page on phones/tablets; on laptops it moves up into the top bar.
 * (Rendered twice — the copy that doesn't fit the screen size is hidden.)
 */
export function TopTitle({ children }: { children: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setSlot(document.getElementById('trainer-top-title')), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <div className="lg:hidden">{children}</div>
      {slot && createPortal(children, slot)}
    </>
  );
}

/** Page title row: animated title, one-line subtitle, compact action on the right. */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <TopTitle>
    <div className="flex items-center justify-between gap-3 pt-1 lg:pt-0">
      <div className="min-w-0">
        <h1 className="m-0 text-[26px] lg:text-[30px] leading-tight font-bold tracking-[-0.03em] text-gyment-text">
          <AnimatedTitle text={title} />
        </h1>
        {subtitle && (
          <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.25 }} className="m-0 mt-0.5 text-[13.5px] text-gyment-muted truncate">
            {subtitle}
          </motion.p>
        )}
      </div>
      {action && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 22, delay: 0.2 }} className="shrink-0">
          {action}
        </motion.div>
      )}
    </div>
    </TopTitle>
  );
}

/** Round icon button for page headers (e.g. "+"). */
export const btnRound = 'w-11 h-11 rounded-full bg-primary hover:bg-primary-dark !text-white inline-flex items-center justify-center cursor-pointer active:scale-95 transition-[transform,background-color] shadow-[0_8px_20px_-10px_rgba(31,137,84,0.8)]';

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`g-card !rounded-[22px] overflow-hidden ${className}`}>{children}</div>;
}

export function Section({ title, action, children, className = '' }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Rise className={className}>
      <div className="flex items-center justify-between gap-3 px-1 mb-2 min-h-9">
        <h2 className="m-0 text-[15px] font-semibold text-gyment-text">{title}</h2>
        {action}
      </div>
      <Card>{children}</Card>
    </Rise>
  );
}

/** Segmented pills with a sliding active background. */
export function Pills<T extends string>({ id, value, onChange, items }: { id: string; value: T; onChange: (v: T) => void; items: { key: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="flex gap-0.5 p-1 rounded-full bg-gyment-text/[0.05] overflow-x-auto [scrollbar-width:none]">
      {items.map((it) => {
        const on = it.key === value;
        return (
          <button key={it.key} role="tab" aria-selected={on} type="button" onClick={() => onChange(it.key)} className={`relative flex-1 min-w-0 h-9 px-2.5 rounded-full text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${on ? 'text-white' : 'text-gyment-muted'}`}>
            {on && <motion.span layoutId={`pill-${id}`} transition={{ type: 'spring', stiffness: 460, damping: 36 }} className="absolute inset-0 rounded-full bg-primary shadow-[0_6px_16px_-8px_rgba(31,137,84,0.7)]" />}
            <span className="relative">
              {it.label}
              {it.count !== undefined && <span className="ml-1.5 opacity-75 tabular-nums">{it.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────── members ───────── */

const STATE: Record<MembershipState, { label: string; cls: string; dot: string }> = {
  active: { label: 'Active', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500' },
  expiring: { label: 'Ending soon', cls: 'bg-amber-500/12 text-amber-700 dark:text-amber-300', dot: 'bg-amber-500' },
  expired: { label: 'Expired', cls: 'bg-red-500/10 text-red-700 dark:text-red-300', dot: 'bg-red-500' },
  frozen: { label: 'Frozen', cls: 'bg-sky-500/10 text-sky-700 dark:text-sky-300', dot: 'bg-sky-500' },
  none: { label: 'No plan', cls: 'bg-gyment-text/[0.06] text-gyment-muted', dot: 'bg-gyment-muted' },
};

export function MembershipBadge({ state }: { state: MembershipState }) {
  const s = STATE[state];
  return (
    <span className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap ${s.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

const TINTS = [
  'bg-emerald-500/14 text-emerald-700 dark:text-emerald-300',
  'bg-sky-500/14 text-sky-700 dark:text-sky-300',
  'bg-violet-500/14 text-violet-700 dark:text-violet-300',
  'bg-amber-500/16 text-amber-700 dark:text-amber-300',
  'bg-rose-500/14 text-rose-700 dark:text-rose-300',
];

export function Avatar({ name, src, size = 44 }: { name: string; src?: string | null; size?: number }) {
  const initials = name.trim().charAt(0).toUpperCase();
  const tint = TINTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className="rounded-2xl object-cover shrink-0" style={{ width: size, height: size }} />
  ) : (
    <span className={`rounded-2xl font-semibold flex items-center justify-center shrink-0 ${tint}`} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials || '?'}
    </span>
  );
}

/** One member row; tappable when `href` is given. */
export function MemberRow({ m, href, right, sub }: { m: TrainerMemberLite; href?: string; right?: React.ReactNode; sub?: React.ReactNode }) {
  const body = (
    <div className="flex items-center gap-3 px-4 py-3">
      <Avatar name={m.name} src={m.avatar} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-[14.5px] font-semibold text-gyment-text">{m.name}</span>
          {m.mine && <span className="shrink-0 h-5 px-1.5 rounded-md bg-primary/12 text-[10.5px] font-bold text-primary-dark dark:text-primary inline-flex items-center">Mine</span>}
        </div>
        <div className="mt-0.5 text-[12.5px] text-gyment-muted truncate">
          {m.memberCode}
          {sub ? <> · {sub}</> : null}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {right ?? <MembershipBadge state={m.membership} />}
        {href && <ChevronRight className="w-4 h-4 text-gyment-muted" />}
      </div>
    </div>
  );
  return (
    <motion.div variants={rise}>
      {href ? (
        <Link href={href} className="block active:bg-gyment-text/[0.05] hover:bg-gyment-text/[0.025] transition-colors">
          {body}
        </Link>
      ) : (
        body
      )}
    </motion.div>
  );
}

/* ───────── states ───────── */

export function Empty({ icon: Icon, title, hint, action }: { icon: React.ComponentType<{ className?: string }>; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="px-6 py-10 text-center">
      <span className="mx-auto w-14 h-14 rounded-[18px] bg-primary/10 text-primary flex items-center justify-center">
        <Icon className="w-6 h-6" />
      </span>
      <p className="m-0 mt-3 text-[15px] font-semibold text-gyment-text">{title}</p>
      {hint && <p className="m-0 mt-1 mx-auto max-w-xs text-[13px] text-gyment-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

export function RowSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-gyment-border">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <span className="g-bone w-11 h-11 !rounded-2xl" />
          <div className="flex-1 space-y-2">
            <span className="g-bone block h-3 w-1/2" />
            <span className="g-bone block h-2.5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export const ErrorLine = ({ text }: { text: string }) => <p className="m-0 px-4 py-4 text-[13.5px] text-red-600 dark:text-red-400">{text}</p>;

/* ───────── format ───────── */

export const fmtDate = (iso: string | null, withYear = false) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'Asia/Kolkata' }) : '—';
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

export function ago(iso: string | null) {
  if (!iso) return 'Never';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

/* ───────── buttons & fields ───────── */

export const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 h-11 px-5 rounded-full bg-primary hover:bg-primary-dark !text-white text-[14px] font-semibold disabled:opacity-60 cursor-pointer active:scale-[0.97] transition-[transform,background-color] shadow-[0_8px_20px_-10px_rgba(31,137,84,0.8)]';
export const btnSoft =
  'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-full bg-primary/10 text-[13px] font-semibold text-primary-dark dark:text-primary hover:bg-primary/15 cursor-pointer active:scale-[0.97] transition-transform disabled:opacity-50';
export const btnGhost = 'inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full text-[13px] font-semibold text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05] cursor-pointer';
export const field =
  'w-full h-11 px-3.5 rounded-2xl border border-gyment-border bg-gyment-text/[0.02] text-[14.5px] text-gyment-text outline-none focus:border-primary focus:bg-transparent transition-colors placeholder:text-gyment-muted';
