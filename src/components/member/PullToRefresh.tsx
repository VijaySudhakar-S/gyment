'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { RefreshCw } from 'lucide-react';

const TRIGGER = 70;
const MAX = 110;

/** Pull down at the top of the page to refresh (touch only). */
export function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<void> }) {
  const pull = useMotionValue(0);
  const [busy, setBusy] = useState(false);
  const start = useRef<number | null>(null);
  const busyRef = useRef(false);
  const rotate = useTransform(pull, [0, TRIGGER], [0, 270]);
  const opacity = useTransform(pull, [0, 25, TRIGGER], [0, 0.6, 1]);
  const y = useTransform(pull, (v) => Math.min(v, MAX) * 0.6);

  useEffect(() => {
    const down = (e: TouchEvent) => {
      start.current = window.scrollY <= 0 && !busyRef.current && e.touches.length === 1 ? e.touches[0].clientY : null;
    };
    const move = (e: TouchEvent) => {
      if (start.current === null) return;
      const d = e.touches[0].clientY - start.current;
      if (d <= 0 || window.scrollY > 0) {
        pull.set(0);
        return;
      }
      pull.set(Math.min(MAX, d * 0.5)); // resistance
    };
    const up = async () => {
      if (start.current === null) return;
      start.current = null;
      if (pull.get() >= TRIGGER) {
        busyRef.current = true;
        setBusy(true);
        animate(pull, TRIGGER, { duration: 0.15 });
        try {
          await Promise.all([onRefresh(), new Promise((r) => setTimeout(r, 600))]);
        } finally {
          busyRef.current = false;
          setBusy(false);
          animate(pull, 0, { type: 'spring', stiffness: 300, damping: 28 });
        }
      } else animate(pull, 0, { type: 'spring', stiffness: 400, damping: 30 });
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', up);
    };
  }, [onRefresh, pull]);

  return (
    <motion.div aria-hidden={!busy} style={{ y, opacity }} className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-40">
      <span className="w-10 h-10 rounded-full bg-white dark:bg-[#1a221e] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.35)] flex items-center justify-center text-[#2fae68]">
        <motion.span style={{ rotate: busy ? undefined : rotate }} animate={busy ? { rotate: 360 } : undefined} transition={busy ? { duration: 0.8, repeat: Infinity, ease: 'linear' } : undefined} className="flex">
          <RefreshCw className="w-[18px] h-[18px]" />
        </motion.span>
      </span>
      {busy && <span className="sr-only">Refreshing</span>}
    </motion.div>
  );
}
