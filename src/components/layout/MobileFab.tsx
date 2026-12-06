'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';

export interface FabItem {
  icon: React.ElementType;
  label: string;
  onClick?: () => void;
  href?: string;
}

/**
 * Phone/tablet floating action button, sitting just above the bottom nav — like a native app.
 * One item: an extended pill that shrinks to a circle while scrolling down.
 * Several items: a "+" that opens a small speed-dial menu.
 */
export function MobileFab({ items }: { items: FabItem[] }) {
  const [mounted, setMounted] = useState(false);
  const [small, setSmall] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 0);
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) > 6) setSmall(y > last && y > 80);
      last = y;
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener('scroll', on);
    };
  }, []);

  if (!mounted || !items.length) return null;
  const one = items.length === 1 ? items[0] : null;
  const pos = 'fixed right-4 z-[45] bottom-[calc(6.25rem+env(safe-area-inset-bottom,0px))] md:hidden';
  const btn = 'h-14 rounded-full bg-[linear-gradient(135deg,#35c477_0%,#1f8954_100%)] !text-white shadow-[0_14px_30px_-10px_rgba(31,137,84,0.75)] flex items-center justify-center gap-2 font-semibold text-[15px] active:scale-95 transition-transform';

  const content = one ? (
    <motion.div className={pos} initial={{ scale: 0.6, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 24, delay: 0.25 }}>
      {(() => {
        const inner = (
          <motion.span layout className={`${btn} ${small ? 'w-14 px-0' : 'px-5'}`} transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
            <one.icon className="w-5 h-5 shrink-0" />
            <AnimatePresence initial={false}>
              {!small && (
                <motion.span key="l" initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} exit={{ opacity: 0, width: 0 }} className="overflow-hidden whitespace-nowrap">
                  {one.label}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.span>
        );
        return one.href ? <Link href={one.href} aria-label={one.label}>{inner}</Link> : <button type="button" onClick={one.onClick} aria-label={one.label} className="cursor-pointer">{inner}</button>;
      })()}
    </motion.div>
  ) : (
    <>
      <AnimatePresence>
        {open && <motion.div key="bd" className="fixed inset-0 z-[44] bg-black/25 backdrop-blur-[2px] md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />}
      </AnimatePresence>
      <div className={`${pos} flex flex-col items-end gap-3`}>
        <AnimatePresence>
          {open &&
            items.map((it, i) => {
              const body = (
                <span className="h-12 pl-4 pr-5 rounded-full bg-white dark:bg-[#1b221e] shadow-[0_10px_24px_-10px_rgba(0,0,0,0.35)] flex items-center gap-2.5 text-[14.5px] font-semibold text-gyment-text">
                  <span className="w-8 h-8 rounded-full bg-primary/12 text-[#1f8954] flex items-center justify-center"><it.icon className="w-4 h-4" /></span>
                  {it.label}
                </span>
              );
              return (
                <motion.div key={it.label} initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.9 }} transition={{ type: 'spring', stiffness: 420, damping: 28, delay: (items.length - 1 - i) * 0.04 }}>
                  {it.href ? (
                    <Link href={it.href} onClick={() => setOpen(false)}>{body}</Link>
                  ) : (
                    <button type="button" className="cursor-pointer" onClick={() => { setOpen(false); it.onClick?.(); }}>{body}</button>
                  )}
                </motion.div>
              );
            })}
        </AnimatePresence>
        <motion.button type="button" aria-label={open ? 'Close' : 'Quick actions'} aria-expanded={open} onClick={() => setOpen((o) => !o)} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 24, delay: 0.25 }} className={`${btn} w-14 cursor-pointer`}>
          <motion.span animate={{ rotate: open ? 135 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
            {open ? <X className="w-6 h-6 -rotate-[135deg]" /> : <Plus className="w-6 h-6" />}
          </motion.span>
        </motion.button>
      </div>
    </>
  );
  return createPortal(content, document.body);
}
