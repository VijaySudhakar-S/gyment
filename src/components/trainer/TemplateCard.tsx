'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import type { TrainerWorkoutExercise } from '@/types/trainer';

const rest = (s: number | null) => (!s ? '' : s < 60 ? `${s}s` : `${Math.round((s / 60) * 10) / 10}m`);

/** Exercises grouped by day — compact: day on the left, one line per exercise. */
export function ExerciseList({ exercises, notes }: { exercises: TrainerWorkoutExercise[]; notes?: string | null }) {
  const byDay = exercises.reduce<Record<string, TrainerWorkoutExercise[]>>((acc, x) => ((acc[x.day || 'Any'] ??= []).push(x), acc), {});
  return (
    <div className="space-y-1.5">
      {notes && <p className="m-0 mb-1 text-[12.5px] text-gyment-muted whitespace-pre-line">{notes}</p>}
      {Object.entries(byDay).map(([day, xs]) => (
        <div key={day} className="flex gap-2.5 rounded-xl bg-gyment-text/[0.03] px-2.5 py-1.5">
          <span className="shrink-0 w-9 pt-[3px] text-[11.5px] font-bold text-primary-dark dark:text-primary">{day}</span>
          <ul className="m-0 p-0 list-none flex-1 min-w-0">
            {xs.map((x, i) => (
              <li key={i} className="flex items-baseline justify-between gap-2 py-0.5">
                <span className="truncate text-[13.5px] text-gyment-text">{x.name}</span>
                <span className="shrink-0 text-[12px] text-gyment-muted tabular-nums">
                  {[x.sets && x.reps ? `${x.sets}×${x.reps}` : x.reps, x.weight ? `${x.weight}${/^\d+(\.\d+)?$/.test(x.weight) ? 'kg' : ''}` : null, rest(x.restSec)].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Expandable row: title + meta, opens to show the exercises and actions. */
export function ExpandRow({ title, meta, badge, children, dim }: { title: string; meta: string; badge?: React.ReactNode; children: React.ReactNode; dim?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={dim ? 'opacity-70' : ''}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="w-full flex items-center gap-3 px-4 py-3.5 text-left cursor-pointer active:bg-gyment-text/[0.04]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-[14.5px] font-semibold text-gyment-text">{title}</span>
            {badge}
          </div>
          <div className="mt-0.5 text-[12.5px] text-gyment-muted truncate">{meta}</div>
        </div>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-gyment-muted"><ChevronDown className="w-4.5 h-4.5" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="px-4 pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
