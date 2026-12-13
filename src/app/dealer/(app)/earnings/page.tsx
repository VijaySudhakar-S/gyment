'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, BadgeIndianRupee, Loader2, ReceiptText } from 'lucide-react';
import { Empty, MHeader, Rise, Stagger, fmtDay } from '@/components/member/MemberKit';
import { COMMISSION_LOOK, MintBanner, inr } from '@/components/dealer/DealerShell';
import { dealerApi } from '@/lib/api/dealer/dealer.api';
import type { DealerCommissionRow, DealerPayoutRow } from '@/types/dealer';

/** Commission history (every gym payment) and payouts received. */
export default function DealerEarningsPage() {
  const [tab, setTab] = useState<'earned' | 'payouts'>('earned');
  const [items, setItems] = useState<DealerCommissionRow[] | null>(null);
  const [payouts, setPayouts] = useState<DealerPayoutRow[]>([]);
  const [totals, setTotals] = useState({ pending: 0, ready: 0, paid: 0 });
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dealerApi
      .earnings()
      .then((r) => {
        setItems(r.items);
        setCursor(r.nextCursor);
        setPayouts(r.payouts ?? []);
        setTotals(r.totals);
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const r = await dealerApi.earnings(cursor);
      setItems((x) => [...(x ?? []), ...r.items]);
      setCursor(r.nextCursor);
    } finally {
      setMore(false);
    }
  };

  if (error) return <Empty icon={AlertCircle} title="Couldn’t load your earnings" hint={error} />;
  if (!items) return <div className="space-y-3 animate-pulse"><div className="h-32 rounded-[24px] bg-gyment-text/[0.05]" />{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-[18px] bg-gyment-text/[0.05]" />)}</div>;

  return (
    <Stagger className="space-y-4">
      <Rise><MHeader title="Earnings" subtitle="Your share of every payment your gyms make." /></Rise>
      <Rise>
        <MintBanner>
          <div className="text-[12.5px] font-semibold text-[#1f8954]">Total earned</div>
          <div className="mt-1 text-[38px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[#14532d] dark:text-white">{inr(totals.pending + totals.ready + totals.paid)}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="h-8 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12.5px] font-semibold text-[#1f8954] inline-flex items-center">Ready {inr(totals.ready)}</span>
            <span className="h-8 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12.5px] font-semibold text-gyment-text inline-flex items-center">Waiting {inr(totals.pending)}</span>
            <span className="h-8 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12.5px] font-semibold text-gyment-text inline-flex items-center">Paid {inr(totals.paid)}</span>
          </div>
        </MintBanner>
      </Rise>
      <Rise>
        <div className="grid grid-cols-2 p-1 rounded-full bg-gyment-text/[0.05]">
          {(['earned', 'payouts'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`relative h-10 rounded-full text-[13.5px] font-semibold cursor-pointer ${tab === t ? 'text-white' : 'text-gyment-muted'}`}>
              {tab === t && <motion.span layoutId="dealer-earn-tab" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
              <span className="relative">{t === 'earned' ? 'Earned' : `Payouts (${payouts.length})`}</span>
            </button>
          ))}
        </div>
      </Rise>
      <AnimatePresence mode="wait">
        {tab === 'earned' ? (
          <motion.div key="earned" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.2 }}>
            {items.length === 0 ? (
              <Empty icon={BadgeIndianRupee} title="Nothing yet" hint="When a gym you brought pays Gyment, your share shows up here." />
            ) : (
              <div className="rounded-[22px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] divide-y divide-gyment-text/[0.06]">
                {items.map((c) => (
                  <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold text-gyment-text truncate">{c.gymName}</div>
                      <div className="text-[12px] text-gyment-muted">
                        {c.amount < 0 ? 'Taken back (refund)' : c.kind === 'BONUS' ? 'First-payment bonus' : `${c.rate}% of ${inr(c.baseAmount)}`} · {fmtDay(c.createdAt)}
                        {c.status === 'PENDING' && ` · ready ${fmtDay(c.readyOn)}`}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-[14px] font-bold tabular-nums ${c.amount < 0 ? 'text-red-600' : 'text-gyment-text'}`}>{c.amount < 0 ? '−' : '+'}{inr(Math.abs(c.amount))}</div>
                      <div className={`text-[11px] font-semibold ${COMMISSION_LOOK[c.status].cls}`}>{COMMISSION_LOOK[c.status].label}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {cursor && (
              <button type="button" onClick={loadMore} disabled={more} className="mt-3 w-full h-11 rounded-2xl bg-gyment-text/[0.05] text-[13.5px] font-semibold text-gyment-text inline-flex items-center justify-center gap-2 cursor-pointer">
                {more && <Loader2 className="w-4 h-4 animate-spin" />} Show more
              </button>
            )}
          </motion.div>
        ) : (
          <motion.div key="payouts" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
            {payouts.length === 0 ? (
              <Empty icon={ReceiptText} title="No payouts yet" hint="Money ready to pay is sent to your UPI early each month." />
            ) : (
              <div className="space-y-2.5">
                {payouts.map((p) => (
                  <div key={p.id} className="rounded-[20px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[18px] font-extrabold tabular-nums text-gyment-text">{inr(p.net)}</span>
                      <span className="h-6 px-2 rounded-full bg-[#2fae68]/12 text-[#1f8954] text-[11px] font-semibold inline-flex items-center">✓ Paid {fmtDay(p.paidAt, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                    <div className="mt-1 text-[12.5px] text-gyment-muted">
                      {p.method} · ref {p.reference} · {p.count} item{p.count === 1 ? '' : 's'}
                      {p.tds > 0 && ` · ${inr(p.amount)} − TDS ${inr(p.tds)}`}
                    </div>
                    <a href={`/dealer/slip/${p.id}`} className="mt-2 inline-flex h-8 px-3 rounded-full bg-primary/10 !text-primary-dark dark:!text-primary text-[12.5px] font-semibold items-center">View statement</a>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Stagger>
  );
}
