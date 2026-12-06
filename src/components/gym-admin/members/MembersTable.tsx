'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Pencil, Power, Trash2 } from 'lucide-react';
import { Chip, PersonCell, RowActions, StatusDot, rowMotion } from '@/components/gym-admin/shared/list/ListKit';
import { MEMBER_STATE_META } from '@/constants/members';
import { fmtDate, fmtMoney, timeAgo } from '@/lib/formatters';
import type { MembersTableProps } from '@/types/membershipsUi';

const GRID = 'lg:grid lg:grid-cols-[minmax(220px,1.5fr)_minmax(170px,1.1fr)_120px_110px_minmax(110px,0.8fr)_110px_120px] lg:items-center lg:gap-4';

function daysText(daysLeft: number | null, state: string) {
  if (daysLeft === null) return null;
  if (state === 'expired') return daysLeft === 0 ? 'Ended today' : `Ended ${Math.abs(daysLeft)}d ago`;
  return `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
}

/** Members list: click a row to open the member; Edit / Disable / Delete in the menu. */
export function MembersTable({ items, onOpen, onEdit, onToggleActive, onDelete, canDelete }: MembersTableProps) {
  return (
    <div>
      <div className={`hidden ${GRID} px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-gyment-muted border-b border-primary/10`}>
        <span>Member</span>
        <span>Plan</span>
        <span>Status</span>
        <span>Dues</span>
        <span>Trainer</span>
        <span>Last visit</span>
        <span className="text-right">Actions</span>
      </div>
      <ul className="g-stagger m-0 p-0 list-none divide-y divide-primary/10">
        <AnimatePresence initial={false}>
          {items.map((m, i) => {
            const st = MEMBER_STATE_META[m.state];
            const ends = m.endDate ? fmtDate(m.endDate) : null;
            const sub = m.state === 'expiring' || m.state === 'expired' ? daysText(m.daysLeft, m.state) : ends ? `Till ${ends}` : null;
            return (
              <motion.li
                key={m.id}
                layout
                {...rowMotion}
                transition={{ ...rowMotion.transition, delay: Math.min(i, 10) * 0.025 }}
                onClick={() => onOpen(m)}
                className={`${GRID} px-4 sm:px-5 py-3 flex flex-col gap-1.5 cursor-pointer hover:bg-primary/3`}
              >
                {/* phone: two compact lines */}
                <div className="lg:hidden flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <PersonCell name={m.name} sub={`${m.memberCode} · ${m.phone}`} />
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusDot label={st.label} dot={st.dot} text={st.text} />
                    {m.due > 0 && <Chip className="bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300">{fmtMoney(m.due)} due</Chip>}
                  </div>
                </div>
                <div className="lg:hidden flex items-center justify-between gap-3 pl-13 text-[12.5px] text-gyment-muted">
                  <span className="truncate">
                    <span className="text-gyment-text font-medium">{m.plan?.name ?? 'No plan'}</span>
                    {sub && <span className={m.state === 'expiring' ? 'text-amber-700' : m.state === 'expired' ? 'text-danger' : ''}> · {sub}</span>}
                  </span>
                  <span className="shrink-0">{m.lastVisit ? timeAgo(m.lastVisit) : 'No visits'}</span>
                </div>

                <div className="hidden lg:block min-w-0"><PersonCell name={m.name} sub={`${m.memberCode} · ${m.phone}`} /></div>
                <div className="hidden lg:block min-w-0">
                  <div className="text-[13.5px] font-medium text-gyment-text truncate">{m.plan?.name ?? <span className="text-gyment-muted font-normal">No plan</span>}</div>
                  {sub && <div className={`text-[12px] truncate ${m.state === 'expiring' ? 'text-amber-700 dark:text-amber-300' : m.state === 'expired' ? 'text-danger' : 'text-gyment-muted'}`}>{sub}</div>}
                </div>
                <div className="hidden lg:block"><StatusDot label={st.label} dot={st.dot} text={st.text} /></div>
                <span className="hidden lg:inline text-[13px] tabular-nums">
                  {m.due > 0 ? <Chip className="bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300">{fmtMoney(m.due)} due</Chip> : <span className="text-gyment-muted">Paid</span>}
                </span>
                <span className="hidden lg:inline text-[13px] text-gyment-text truncate">
                  {m.trainer?.name ?? <span className="text-gyment-muted">—</span>}
                </span>
                <span className="hidden lg:inline text-[13px] text-gyment-muted">
                  {m.lastVisit ? timeAgo(m.lastVisit) : 'Never'}
                </span>
                <div className="hidden lg:block" onClick={(e) => e.stopPropagation()}>
                  <RowActions
                    primary={{ key: 'open', label: 'View', onClick: () => onOpen(m) }}
                    more={[
                      { key: 'edit', label: 'Edit details', icon: <Pencil className="w-4 h-4" />, onClick: () => onEdit(m) },
                      { key: 'toggle', label: m.state === 'inactive' ? 'Mark active' : 'Mark inactive', icon: <Power className="w-4 h-4" />, onClick: () => onToggleActive(m) },
                      ...(canDelete ? [{ key: 'del', label: 'Delete', icon: <Trash2 className="w-4 h-4" />, danger: true, onClick: () => onDelete(m) }] : []),
                    ]}
                  />
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
