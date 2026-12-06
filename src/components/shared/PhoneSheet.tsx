'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion';

const mq = '(max-width: 639px)';
const sub = (cb: () => void) => {
  const m = window.matchMedia(mq);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
/** True on phones (< 640px). */
export const useIsPhone = () => useSyncExternalStore(sub, () => window.matchMedia(mq).matches, () => false);

/**
 * Native-style bottom sheet for phones: slides up with a spring, dims the page,
 * and closes by tapping outside, pressing Esc, or dragging the handle down.
 */
export function PhoneSheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: React.ReactNode; label?: string }) {
  const drag = useDragControls();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', esc);
    };
  }, [open, onClose]);

  const end = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) onClose();
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[1000]" role="dialog" aria-modal="true" aria-label={label}>
          <motion.div
            className="absolute inset-0 bg-[rgba(10,20,15,0.45)] dark:bg-[rgba(190,200,195,0.14)] backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.div
            className="absolute inset-x-0 bottom-0 max-h-[94dvh] flex flex-col rounded-t-[26px] bg-white dark:bg-[#171c19] border-t border-white/60 dark:border-white/[0.08] shadow-[0_-20px_50px_-20px_rgba(0,0,0,0.35)] overflow-hidden pb-[env(safe-area-inset-bottom,0px)]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={end}
          >
            {/* grab handle — drag down to close */}
            <div onPointerDown={(e) => drag.start(e)} className="shrink-0 pt-2.5 pb-1 flex justify-center cursor-grab touch-none">
              <span className="w-10 h-1.5 rounded-full bg-gyment-text/15 dark:bg-white/25" />
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
