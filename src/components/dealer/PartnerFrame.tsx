'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AppBackdrop } from '@/components/layout/AppBackdrop';

/** Simple centred frame for the public partner pages (apply, login). */
export function PartnerFrame({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="relative min-h-dvh bg-gyment-bg text-gyment-text">
      <AppBackdrop />
      <div className={`relative mx-auto w-full ${wide ? 'max-w-3xl' : 'max-w-md'} px-4 py-[calc(1.25rem+env(safe-area-inset-top,0px))]`}>
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 !text-gyment-text">
            <span className="w-9 h-9 rounded-xl app-sidebar-surface text-white font-extrabold flex items-center justify-center">G</span>
            <span className="text-[16px] font-extrabold tracking-[0.04em]">GYMENT</span>
            <span className="h-6 px-2 rounded-full bg-primary/10 text-primary-dark dark:text-primary text-[11.5px] font-semibold inline-flex items-center">Partner</span>
          </Link>
        </motion.div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export const fieldCls = (bad?: boolean) =>
  `w-full h-12 px-4 rounded-2xl border bg-white/90 dark:bg-white/[0.04] text-[15px] text-gyment-text outline-none transition-colors focus:border-primary ${bad ? 'border-red-400' : 'border-gyment-text/10'}`;
