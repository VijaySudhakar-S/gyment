'use client';

import React, { useRef } from 'react';
import { motion } from 'framer-motion';

/** Six boxes for a 6-digit PIN. Typing moves forward, backspace moves back, paste fills all. */
export function PinField({ value, onChange, autoFocus, invalid, label, onComplete }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; invalid?: boolean; label: string; onComplete?: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const set = (v: string) => {
    const clean = v.replace(/\D/g, '').slice(0, 6);
    onChange(clean);
    if (clean.length === 6) onComplete?.(clean);
    return clean;
  };
  return (
    <div>
      <div className="mb-2 text-[12.5px] font-medium text-gyment-muted">{label}</div>
      <motion.div
        className="grid grid-cols-6 gap-2"
        animate={invalid ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }}
        transition={{ duration: 0.35 }}
        role="group"
        aria-label={label}
      >
        {Array.from({ length: 6 }, (_, i) => {
          const ch = value[i] ?? '';
          const active = i === Math.min(value.length, 5);
          return (
            <input
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="password"
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              autoFocus={autoFocus && i === 0}
              aria-label={`Digit ${i + 1}`}
              value={ch}
              onFocus={(e) => {
                // always type into the next empty box
                if (i > value.length) refs.current[value.length]?.focus();
                e.target.select();
              }}
              onChange={(e) => {
                const typed = e.target.value.replace(/\D/g, '');
                if (!typed) return;
                const next = set((value.slice(0, i) + typed).slice(0, 6));
                refs.current[Math.min(next.length, 5)]?.focus();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace') {
                  e.preventDefault();
                  const next = value.slice(0, Math.max(0, ch ? i : i - 1));
                  set(next);
                  refs.current[Math.max(0, next.length)]?.focus();
                }
              }}
              onPaste={(e) => {
                e.preventDefault();
                const next = set(e.clipboardData.getData('text'));
                refs.current[Math.min(next.length, 5)]?.focus();
              }}
              className={`h-14 w-full rounded-2xl border text-center text-[22px] font-bold text-gyment-text bg-white/85 dark:bg-white/[0.05] outline-none transition-[border-color,box-shadow] ${
                invalid ? 'border-red-400' : ch || active ? 'border-primary/60 shadow-[0_0_0_4px_rgba(47,174,104,0.10)]' : 'border-gyment-text/10'
              }`}
            />
          );
        })}
      </motion.div>
    </div>
  );
}
