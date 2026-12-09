'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound, Trash2, Users } from 'lucide-react';
import { Chip, PersonCell, RowActions, StatusDot, rowMotion } from '@/components/gym-admin/shared/list/ListKit';
import { TRAINER_STATUS_META } from '@/constants/team';
import type { TrainerItem } from '@/types/team';

export interface TrainerTableProps {
  items: TrainerItem[];
  onEdit: (t: TrainerItem) => void;
  onReset: (t: TrainerItem) => void;
  onRemove: (t: TrainerItem) => void;
}

const GRID = 'md:grid md:grid-cols-[minmax(220px,1.6fr)_130px_minmax(130px,1fr)_120px_120px_150px] md:items-center md:gap-4';

export function TrainerTable({ items, onEdit, onReset, onRemove, readOnly }: TrainerTableProps & { readOnly?: boolean }) {
  return (
    <div>
      <div className={`hidden ${GRID} px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-gyment-muted border-b border-primary/10`}>
        <span>Trainer</span>
        <span>Mobile</span>
        <span>Specialization</span>
        <span>Members</span>
        <span>Status</span>
        <span className="text-right">Actions</span>
      </div>
      <ul className="g-stagger m-0 p-0 list-none divide-y divide-primary/10">
        <AnimatePresence initial={false}>
          {items.map((t, i) => (
            <motion.li key={t.id} layout {...rowMotion} transition={{ ...rowMotion.transition, delay: Math.min(i, 10) * 0.03 }} className={`${GRID} px-4 sm:px-5 py-3.5 flex flex-col gap-3 hover:bg-primary/[0.025]`}>
              <PersonCell
                name={t.name}
                sub={t.email ?? (t.canLogin ? 'Signs in with mobile' : 'No login')}
                badge={!t.canLogin && t.status !== 'INACTIVE' ? <Chip className="bg-red-50 text-red-600 !h-5 !px-2">Login off</Chip> : undefined}
              />
              <span className="text-[13px] text-gyment-text tabular-nums">
                <span className="md:hidden text-gyment-muted">Mobile · </span>
                {t.phone}
              </span>
              <span className="min-w-0">{t.specialization ? <Chip className="bg-primary/[0.08] text-primary-dark dark:text-primary max-w-full truncate">{t.specialization}</Chip> : <span className="text-[13px] text-gyment-muted">—</span>}</span>
              <span className="inline-flex items-center gap-1.5 text-[13px] text-gyment-text tabular-nums">
                <Users className="w-3.5 h-3.5 text-gyment-muted" /> {t.assignedMembersCount}
                <span className="text-gyment-muted">member{t.assignedMembersCount === 1 ? '' : 's'}</span>
              </span>
              <StatusDot {...TRAINER_STATUS_META[t.status]} />
              {!readOnly && <RowActions
                primary={{ key: 'edit', label: 'Edit', onClick: () => onEdit(t) }}
                more={[
                  {
                    key: 'pw',
                    label: 'Set new password',
                    icon: <KeyRound className="w-4 h-4" />,
                    disabled: !t.canResetPassword,
                    reason: !t.userId ? 'This trainer has no login.' : 'They also work at another gym, so only they can change it.',
                    onClick: () => onReset(t),
                  },
                  { key: 'remove', label: 'Remove trainer', icon: <Trash2 className="w-4 h-4" />, danger: true, onClick: () => onRemove(t) },
                ]}
              />}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
