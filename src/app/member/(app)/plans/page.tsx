'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarRange, ReceiptText, Snowflake, Wallet } from 'lucide-react';
import { useMemberApp } from '@/context/MemberAppContext';
import { memberAppApi } from '@/lib/api/member/memberApp.api';
import { Empty, MHeader, Rise, Stagger, fmtDay } from '@/components/member/MemberKit';
import type { MemberPlanPeriod, MemberPlans } from '@/types/memberApp';

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const long = { day: 'numeric', month: 'short', year: 'numeric' } as const;
const STATE: Record<MemberPlanPeriod['state'], { label: string; cls: string; dot: string }> = {
  current: { label: 'Current', cls: 'bg-[#2fae68]/12 text-[#1f8954]', dot: 'bg-[#2fae68]' },
  upcoming: { label: 'Starts soon', cls: 'bg-sky-500/12 text-sky-700 dark:text-sky-300', dot: 'bg-sky-500' },
  ended: { label: 'Ended', cls: 'bg-gyment-text/[0.06] text-gyment-muted', dot: 'bg-gyment-text/25' },
  cancelled: { label: 'Cancelled', cls: 'bg-red-500/10 text-red-600', dot: 'bg-red-400' },
};

/** Plans: my membership timeline and every payment, with what's still due. */
export default function MemberPlansPage() {
  const [v, setV] = useState<MemberPlans | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'plans' | 'payments'>('plans');
  const [nowMs] = useState(() => Date.now());
  const { home } = useMemberApp();
  const pays = home?.features.payments ?? false;
  useEffect(() => {
    memberAppApi.plans().then(setV).catch((e) => setError((e as Error).message));
  }, []);

  if (error) return <Empty icon={CalendarRange} title="Couldn’t load your plans" hint={error} />;
  if (!v) return <div className="space-y-3 animate-pulse"><div className="h-8 w-1/2 rounded-xl bg-gyment-text/[0.06]" /><div className="h-24 rounded-[24px] bg-gyment-text/[0.05]" />{[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-[22px] bg-gyment-text/[0.05]" />)}</div>;

  return (
    <Stagger className="space-y-4">
      <Rise><MHeader title="My plans" subtitle={v.totals.since ? `Member since ${fmtDay(v.totals.since, { month: 'long', year: 'numeric' })}` : undefined} /></Rise>

      <Rise>
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#e6f7ee] via-[#d9f2e4] to-[#c9ecd8] dark:from-[#16241c] dark:via-[#121c17] dark:to-[#0f1512] dark:ring-1 dark:ring-[#2fae68]/20 p-4">
          <span aria-hidden className="absolute -right-12 -bottom-16 w-48 h-48 rounded-full bg-white/40 dark:bg-white/[0.04]" />
          <ReceiptText aria-hidden className="absolute right-4 top-4 w-16 h-16 text-[#1f8954]/10" />
          <div className="relative text-[12.5px] font-semibold text-[#1f8954]">{pays ? 'Paid so far' : 'Current plan'}</div>
          <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={`relative mt-1 font-extrabold leading-none tracking-[-0.03em] text-[#14532d] dark:text-white ${pays ? 'text-[38px] tabular-nums' : 'text-[28px] pr-16'}`}>
            {pays ? money(v.totals.paid) : v.periods.find((p) => p.state === 'current')?.planName ?? 'No active plan'}
          </motion.div>
          <div className="relative mt-3">
            {v.totals.due > 0 ? (
              <span className="h-8 px-3 rounded-full bg-red-500/10 text-red-600 text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Wallet className="w-4 h-4" /> {money(v.totals.due)} to pay at the front desk</span>
            ) : v.periods.length > 0 && !v.periods.some((p) => p.state === 'current' || p.state === 'upcoming') ? (
              <span className="h-8 px-3 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[12.5px] font-semibold inline-flex items-center gap-1.5">Plan ended — renew at the front desk</span>
            ) : (
              <span className="h-8 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[#1f8954] text-[12.5px] font-semibold inline-flex items-center gap-1.5">✓ Nothing due — you’re all clear</span>
            )}
          </div>
        </div>
      </Rise>

      {pays && (
      <Rise>
        <div className="grid grid-cols-2 p-1 rounded-full bg-gyment-text/[0.05]">
          {(['plans', 'payments'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`relative h-10 px-5 rounded-full text-[13.5px] font-semibold cursor-pointer ${tab === t ? 'text-white' : 'text-gyment-muted'}`}>
              {tab === t && <motion.span layoutId="plans-tab" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
              <span className="relative">{t === 'plans' ? `Plans (${v.periods.length})` : `Payments (${v.payments.length})`}</span>
            </button>
          ))}
        </div>
      </Rise>
      )}

      <AnimatePresence mode="wait">
        {tab === 'plans' || !pays ? (
          <motion.div key="plans" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.2 }}>
            {v.periods.length === 0 ? (
              <Empty icon={CalendarRange} title="No plans yet" hint="Your plans show up here once the gym adds one." />
            ) : (
              <ol className="m-0 p-0 list-none relative">
                <span aria-hidden className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-gyment-text/[0.08]" />
                {v.periods.map((p, i) => {
                  const st = STATE[p.state];
                  const days = Math.max(1, Math.round((new Date(p.end).getTime() - new Date(p.start).getTime()) / 86_400_000));
                  const elapsed = Math.min(days, Math.max(0, Math.round((nowMs - new Date(p.start).getTime()) / 86_400_000)));
                  return (
                    <motion.li key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }} className="relative pl-10 pb-3">
                      <span className={`absolute left-2 top-5 w-4 h-4 rounded-full ring-4 ring-gyment-bg ${st.dot} ${p.state === 'current' ? 'animate-pulse' : ''}`} />
                      <div className={`g-card !rounded-[22px] p-4 ${p.state === 'current' ? '!border-[#2fae68]/40' : ''}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[16px] font-semibold text-gyment-text truncate">{p.planName}</div>
                            <div className="text-[12.5px] text-gyment-muted">{fmtDay(p.start, long)} → {fmtDay(p.end, long)}</div>
                          </div>
                          <span className={`shrink-0 h-6 px-2.5 rounded-full text-[11.5px] font-bold inline-flex items-center ${st.cls}`}>{st.label}</span>
                        </div>
                        {p.state === 'current' && (
                          <div className="mt-3 h-2 rounded-full bg-[#2fae68]/12 overflow-hidden">
                            <motion.div className="h-full rounded-full bg-[#2fae68]" initial={{ width: 0 }} animate={{ width: `${(elapsed / days) * 100}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
                          </div>
                        )}
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
                          <span className="text-gyment-muted">Price <b className="text-gyment-text tabular-nums">{money(p.total)}</b></span>
                          {p.discount > 0 && <span className="text-gyment-muted">Discount <b className="text-[#1f8954] tabular-nums">−{money(p.discount)}</b></span>}
                          <span className="text-gyment-muted">Paid <b className="text-gyment-text tabular-nums">{money(p.paid)}</b></span>
                          {p.due > 0 && <span className="text-red-600 font-semibold tabular-nums">Due {money(p.due)}</span>}
                          {p.frozenDays > 0 && <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300"><Snowflake className="w-3 h-3" /> {p.frozenDays} days on hold</span>}
                        </div>
                      </div>
                    </motion.li>
                  );
                })}
              </ol>
            )}
          </motion.div>
        ) : (
          <motion.div key="payments" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
            {v.payments.length === 0 ? (
              <Empty icon={ReceiptText} title="No payments yet" hint="Payments you make at the gym show up here." />
            ) : (
              <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
                {v.payments.map((p, i) => (
                  <motion.div key={p.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }} className="flex items-center gap-3 px-4 py-3">
                    <span className="w-10 h-10 shrink-0 rounded-xl bg-[#2fae68]/12 text-[#1f8954] flex items-center justify-center"><ReceiptText className="w-4.5 h-4.5" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold text-gyment-text truncate">{p.planName ?? 'Payment'}</div>
                      <div className="text-[12px] text-gyment-muted">{fmtDay(p.date, long)} · {p.method} · {p.invoice}</div>
                    </div>
                    <div className="text-[15px] font-bold tabular-nums text-gyment-text">{money(p.amount)}</div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Stagger>
  );
}
