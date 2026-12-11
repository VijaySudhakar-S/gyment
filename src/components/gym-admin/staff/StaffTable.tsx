'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Dumbbell, KeyRound, Power, Trash2 } from 'lucide-react';
import { Chip, PersonCell, RowActions, StatusDot, rowMotion } from '@/components/gym-admin/shared/list/ListKit';
import { ACCOUNT_STATUS_META, STAFF_ROLE_META } from '@/constants/team';
import { timeAgo } from '@/lib/formatters';
import type { StaffTableProps } from '@/types/teamUi';


const GRID = 'md:grid md:grid-cols-[minmax(220px,1.6fr)_minmax(140px,1fr)_130px_130px_110px_150px] md:items-center md:gap-4';

export function StaffTable({ items, onEdit, onToggle, onReset, onRemove, onCoach }: StaffTableProps) {
  return (
    <div>
      <div className={`hidden ${GRID} px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-gyment-muted border-b border-primary/10`}>
        <span>Name</span>
        <span>Role</span>
        <span>Mobile</span>
        <span>Last sign-in</span>
        <span>Status</span>
        <span className="text-right">Actions</span>
      </div>
      <ul className="g-stagger m-0 p-0 list-none divide-y divide-primary/10">
        <AnimatePresence initial={false}>
          {items.map((m, i) => {
            const locked = m.isYou || m.isOwner;
            const lockReason = m.isOwner ? 'The gym owner can’t be changed here.' : 'You can’t do this to your own account.';
            const st = ACCOUNT_STATUS_META[m.status];
            return (
              <motion.li key={m.id} layout {...rowMotion} transition={{ ...rowMotion.transition, delay: Math.min(i, 10) * 0.03 }} className={`${GRID} px-4 sm:px-5 py-3.5 flex flex-col gap-3 hover:bg-primary/[0.025]`}>
                <PersonCell
                  name={m.name}
                  sub={m.email}
                  badge={
                    <>
                      {m.isOwner && (
                        <Chip className="bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300 !h-5 !px-2 gap-1">
                          <Crown className="w-3 h-3" /> Owner
                        </Chip>
                      )}
                      {m.coach && <Chip className="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 !h-5 !px-2 gap-1"><Dumbbell className="w-3 h-3" /> Trainer too</Chip>}
                      {m.isYou && <Chip className="bg-primary/10 text-primary-dark dark:text-primary !h-5 !px-2">You</Chip>}
                    </>
                  }
                />
                <div className="flex md:flex-col md:items-start items-center gap-2 md:gap-0.5 min-w-0">
                  <Chip className={STAFF_ROLE_META[m.role].tone}>{STAFF_ROLE_META[m.role].label}</Chip>
                  {m.designation && <span className="text-[12px] text-gyment-muted truncate">{m.designation}</span>}
                </div>
                <span className="text-[13px] text-gyment-text tabular-nums">
                  <span className="md:hidden text-gyment-muted">Mobile · </span>
                  {m.phone || '—'}
                </span>
                <span className="text-[13px] text-gyment-muted" title={m.lastLogin ? new Date(m.lastLogin).toLocaleString('en-IN') : undefined}>
                  <span className="md:hidden">Last sign-in · </span>
                  {m.lastLogin ? timeAgo(m.lastLogin) : 'Never'}
                </span>
                <StatusDot {...st} />
                <RowActions
                  primary={{ key: 'edit', label: 'Edit', onClick: () => onEdit(m) }}
                  more={[
                    ...(onCoach && m.role === 'GYM_ADMIN' ? [{ key: 'coach', label: m.coach ? 'Stop working as a trainer' : 'Also works as a trainer', icon: <Dumbbell className="w-4 h-4" />, onClick: () => onCoach(m) }] : []),
                    {
                      key: 'pw',
                      label: 'Set new password',
                      icon: <KeyRound className="w-4 h-4" />,
                      disabled: !m.canResetPassword,
                      reason: m.isYou ? 'Change your own password in Settings.' : m.isOwner ? 'Only the owner can change it.' : 'They also work at another gym, so only they can change it.',
                      onClick: () => onReset(m),
                    },
                    {
                      key: 'toggle',
                      label: m.status === 'ACTIVE' ? 'Disable login' : 'Enable login',
                      icon: <Power className="w-4 h-4" />,
                      disabled: locked,
                      reason: lockReason,
                      onClick: () => onToggle(m),
                    },
                    { key: 'remove', label: 'Remove from gym', icon: <Trash2 className="w-4 h-4" />, danger: true, disabled: locked, reason: lockReason, onClick: () => onRemove(m) },
                  ]}
                />
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
