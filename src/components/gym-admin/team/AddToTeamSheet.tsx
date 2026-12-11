'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Crown, Dumbbell, Headset } from 'lucide-react';
import { ModalShell } from '@/components/shared/ModalShell';
import type { StaffRoleKey } from '@/types/team';

export type TeamRole = StaffRoleKey | 'TRAINER';

const OPTIONS: { role: TeamRole; title: string; body: string; icon: React.ComponentType<{ className?: string }>; tone: string }[] = [
  { role: 'GYM_ADMIN', title: 'Admin', body: 'Full access — members, money, staff, plans and settings.', icon: Crown, tone: 'bg-violet-500/12 text-violet-700 dark:text-violet-300' },
  { role: 'RECEPTIONIST', title: 'Front desk', body: 'Members, check-in and payments, as you allow in Staff permissions.', icon: Headset, tone: 'bg-sky-500/12 text-sky-700 dark:text-sky-300' },
  { role: 'TRAINER', title: 'Trainer', body: 'Their own trainer app for assigned members and workouts.', icon: Dumbbell, tone: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300' },
];

/** "Who are you adding?" — picks the role, then the Team page opens the matching form. */
export function AddToTeamSheet({ open, trainers, onClose, onPick }: { open: boolean; trainers: boolean; onClose: () => void; onPick: (r: TeamRole) => void }) {
  const items = OPTIONS.filter((o) => o.role !== 'TRAINER' || trainers);
  return (
    <ModalShell open={open} onClose={onClose} title="Add to your team" subtitle="Who are you adding? They get their own login." width={480}>
      <motion.div initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }} className="space-y-2.5">
        {items.map((o) => (
          <motion.button
            key={o.role}
            type="button"
            variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onPick(o.role)}
            className="w-full flex items-center gap-3.5 rounded-2xl border border-gyment-text/10 px-4 py-3.5 text-left hover:border-primary/50 hover:bg-primary/[0.04] transition-colors cursor-pointer"
          >
            <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${o.tone}`}><o.icon className="w-5 h-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-gyment-text">{o.title}</span>
              <span className="block text-[12.5px] text-gyment-muted">{o.body}</span>
            </span>
            <ChevronRight className="w-4.5 h-4.5 text-gyment-muted shrink-0" />
          </motion.button>
        ))}
      </motion.div>
    </ModalShell>
  );
}
