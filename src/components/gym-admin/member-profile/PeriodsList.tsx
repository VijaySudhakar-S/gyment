'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Receipt } from 'lucide-react';
import { Chip, EmptyState } from '@/components/gym-admin/shared/list/ListKit';
import { PAY_METHODS } from '@/constants/members';
import { fmtDate, fmtMoney } from '@/lib/formatters';
import type { PeriodStatusKey } from '@/types/memberships';
import type { PeriodsListProps } from '@/types/membershipsUi';

const STATUS: Record<PeriodStatusKey, { label: string; chip: string; rail: string }> = {
  current: { label: 'Current', chip: 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary', rail: 'bg-primary' },
  upcoming: { label: 'Upcoming', chip: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300', rail: 'bg-sky-400' },
  ended: { label: 'Ended', chip: 'bg-stone-100 text-stone-600 dark:bg-white/[0.06] dark:text-stone-300', rail: 'bg-stone-300' },
  cancelled: { label: 'Cancelled', chip: 'bg-stone-100 text-stone-500 line-through dark:bg-white/[0.06]', rail: 'bg-stone-200' },
};
const methodLabel = (m: string) => PAY_METHODS.find((x) => x.value === m)?.label ?? m;

/** Small ring showing how much of a period's bill is paid. */
function PaidRing({ pct, due }: { pct: number; due: boolean }) {
  const r = 15, c = 2 * Math.PI * r;
  return (
    <svg width="38" height="38" viewBox="0 0 38 38" className="-rotate-90 shrink-0" aria-hidden>
      <circle cx="19" cy="19" r={r} fill="none" strokeWidth="4" className="stroke-gyment-text/[0.08]" />
      <motion.circle
        cx="19" cy="19" r={r} fill="none" strokeWidth="4" strokeLinecap="round"
        stroke={due ? '#f59e0b' : '#2fae68'}
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - pct / 100) }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
      />
    </svg>
  );
}

/** Every membership period as a timeline, newest first: dates, how much of the bill is paid, and each receipt. */
export function PeriodsList({ periods, onCollect, onCancel }: PeriodsListProps) {
  if (!periods.length) return <EmptyState icon={Receipt} title="No plans yet" body="Use Renew to give this member a plan." />;
  return (
    <ol className="m-0 p-0 list-none relative">
      <span aria-hidden className="absolute left-[7px] top-3 bottom-3 w-px bg-gyment-text/[0.08]" />
      <AnimatePresence initial={false}>
        {periods.map((p, i) => {
          const s = STATUS[p.status];
          const live = p.status === 'current' || p.status === 'upcoming';
          const paidPct = p.total > 0 ? Math.min(100, (p.paid / p.total) * 100) : 100;
          return (
            <motion.li
              key={p.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.04 }}
              className={`relative pl-8 pb-3 last:pb-0 ${p.status === 'cancelled' ? 'opacity-60' : ''}`}
            >
              <span aria-hidden className={`absolute left-0 top-[22px] w-[15px] h-[15px] rounded-full ring-4 ring-white dark:ring-[#151a17] ${s.rail}`} />

              <div className={`rounded-2xl px-4 py-3 ${live ? (p.status === 'current' ? 'bg-primary/[0.06] dark:bg-white/[0.04]' : 'bg-sky-50/70 dark:bg-sky-500/[0.06]') : 'border border-gyment-text/[0.07]'}`}>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  {/* plan + dates */}
                  <div className="min-w-[180px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-semibold text-gyment-text">{p.plan.name}</span>
                      <Chip className={s.chip}>{s.label}</Chip>
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-gyment-muted whitespace-nowrap tabular-nums">
                      {fmtDate(p.startDate)} – {fmtDate(p.endDate)}
                    </div>
                  </div>

                  {/* paid ring */}
                  <div className="flex items-center gap-3 shrink-0">
                    <PaidRing pct={paidPct} due={p.balance > 0} />
                    <div className="leading-tight">
                      <div className="text-[14px] font-semibold tabular-nums text-gyment-text">
                        {fmtMoney(p.paid)} <span className="font-normal text-gyment-muted text-[12.5px]">of {fmtMoney(p.total)}</span>
                      </div>
                      <div className={`text-[12.5px] font-medium tabular-nums ${p.balance > 0 ? 'text-danger' : 'text-[#1f8954] dark:text-primary'}`}>
                        {p.balance > 0 ? `${fmtMoney(p.balance)} due` : 'Fully paid'}
                        {p.discount > 0 && <span className="text-gyment-muted font-normal"> · {fmtMoney(p.discount)} off</span>}
                      </div>
                    </div>
                  </div>

                  {/* receipts */}
                  {p.payments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                      {p.payments.map((pay) => (
                        <span key={pay.id} title={`${pay.invoiceNumber}, ${methodLabel(pay.method)}`} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg whitespace-nowrap bg-white/80 dark:bg-white/[0.05] border border-gyment-text/[0.07] text-[12px] text-gyment-muted">
                          <Receipt className="w-3.5 h-3.5 text-[#1f8954]" />
                          <b className="text-gyment-text font-semibold tabular-nums">{fmtMoney(pay.amount)}</b>
                          {methodLabel(pay.method)}, {fmtDate(pay.paidAt, false)}
                        </span>
                      ))}
                    </div>
                  )}

                  {((p.balance > 0 && onCollect) || (p.canCancel && onCancel)) && (
                    <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                      {p.balance > 0 && onCollect && (
                        <button type="button" onClick={() => onCollect(p)} className="h-8 px-3.5 rounded-lg bg-[#1f8954] hover:bg-[#1a7547] text-white text-[12.5px] font-semibold cursor-pointer transition-colors">
                          Collect
                        </button>
                      )}
                      {p.canCancel && onCancel && (
                        <button type="button" onClick={() => onCancel(p)} className="h-8 px-2.5 rounded-lg text-[12.5px] font-medium text-gyment-muted hover:text-danger hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer transition-colors">
                          Cancel
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
}
