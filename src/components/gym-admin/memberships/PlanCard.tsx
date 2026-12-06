'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, EyeOff, Eye, Pencil, Trash2, Users } from 'lucide-react';
import { RowActions } from '@/components/gym-admin/shared/list/ListKit';
import { durationLabel, perMonth } from '@/constants/members';
import { fmtMoney } from '@/lib/formatters';
import type { PlanCardProps } from '@/types/membershipsUi';

/** One membership plan as a pricing card. */
export function PlanCard({ plan, index, canManage, onEdit, onDuplicate, onToggle, onDelete }: PlanCardProps) {
  const monthly = plan.durationMonths > 1 ? perMonth(plan.price, plan.durationMonths) : null;
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
      className={`g-card p-5 flex flex-col min-w-0 transition-shadow hover:shadow-[0_14px_34px_rgba(31,137,84,0.12)] ${plan.isActive ? '' : 'opacity-70'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="m-0 text-[16px] font-semibold text-gyment-text truncate">{plan.name}</h3>
            {!plan.isActive && <span className="h-5 px-2 rounded-full text-[10.5px] font-semibold bg-stone-100 text-stone-600 dark:bg-white/[0.06] dark:text-stone-300 inline-flex items-center">Disabled</span>}
          </div>
          <div className="mt-0.5 text-[12.5px] text-gyment-muted">{durationLabel(plan.durationMonths)}</div>
        </div>
        {canManage && (
          <RowActions
            more={[
              { key: 'edit', label: 'Edit', icon: <Pencil className="w-4 h-4" />, onClick: onEdit },
              { key: 'dup', label: 'Duplicate', icon: <Copy className="w-4 h-4" />, onClick: onDuplicate },
              { key: 'toggle', label: plan.isActive ? 'Disable for new members' : 'Enable', icon: plan.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />, onClick: onToggle },
              {
                key: 'del',
                label: 'Delete',
                icon: <Trash2 className="w-4 h-4" />,
                danger: true,
                disabled: plan.inUse,
                reason: 'Members have used this plan — disable it instead.',
                onClick: onDelete,
              },
            ]}
          />
        )}
      </div>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="text-[30px] font-semibold tracking-tight text-gyment-text tabular-nums">{fmtMoney(plan.price)}</span>
        <span className="text-[13px] text-gyment-muted">/ {durationLabel(plan.durationMonths)}</span>
      </div>
      <div className="mt-1 text-[12.5px] text-gyment-muted min-h-[18px]">
        {[monthly ? `≈ ${fmtMoney(monthly)} a month` : null, plan.admissionFee > 0 ? `+ ${fmtMoney(plan.admissionFee)} joining fee` : null].filter(Boolean).join(' · ')}
      </div>

      {plan.description && <p className="m-0 mt-3 text-[13px] text-gyment-text/75 line-clamp-2">{plan.description}</p>}

      {plan.features.length > 0 && (
        <ul className="m-0 mt-3 p-0 list-none space-y-1.5">
          {plan.features.slice(0, 4).map((f) => (
            <li key={f} className="flex items-center gap-2 text-[13px] text-gyment-text">
              <span className="w-4 h-4 rounded-full bg-primary/15 text-primary-dark dark:text-primary flex items-center justify-center shrink-0">
                <Check className="w-3 h-3" />
              </span>
              <span className="truncate">{f}</span>
            </li>
          ))}
          {plan.features.length > 4 && <li className="text-[12px] text-gyment-muted pl-6">+{plan.features.length - 4} more</li>}
        </ul>
      )}

      <div className="mt-auto pt-4">
        <div className="pt-3 border-t border-primary/10 flex items-center justify-between text-[12.5px]">
          <span className="inline-flex items-center gap-1.5 text-gyment-muted">
            <Users className="w-3.5 h-3.5" />
            <b className="text-gyment-text font-semibold tabular-nums">{plan.activeMembers}</b> active member{plan.activeMembers === 1 ? '' : 's'}
          </span>
          {canManage && (
            <button type="button" onClick={onEdit} className="font-semibold text-primary-dark dark:text-primary hover:underline cursor-pointer">
              Edit
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
