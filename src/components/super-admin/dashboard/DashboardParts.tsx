'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { dashItem } from '@/components/shared/DashboardKit';

/** Number that counts up when it first appears. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(Math.round(v)));
  useEffect(() => {
    const c = animate(mv, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

export function DashboardPanel({ title, hint, href, linkLabel = 'View all', children, className = '' }: { title: string; hint?: string; href?: string; linkLabel?: string; children: React.ReactNode; className?: string }) {
  return (
    <motion.section variants={dashItem} className={`g-card p-5 sm:p-6 min-w-0 ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h3 className="m-0 text-[15px] font-semibold text-gyment-text">{title}</h3>
          {hint && <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">{hint}</p>}
        </div>
        {href && (
          <Link href={href} className="shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-full text-[12.5px] font-semibold text-primary-dark dark:text-primary hover:bg-primary/10 transition-colors">
            {linkLabel} <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
      {children}
    </motion.section>
  );
}
