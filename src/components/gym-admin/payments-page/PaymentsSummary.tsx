'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { fmtMoney } from '@/lib/formatters';
import { PAY_METHODS } from '@/constants/members';
import type { PaymentSummary } from '@/types/paymentsPage';

const METHOD_TONE: Record<string, string> = { CASH: 'bg-[#2fae68]', UPI: 'bg-violet-500', CARD: 'bg-sky-500', BANK_TRANSFER: 'bg-amber-500' };

/** Three numbers, a 14-day strip and how this month was paid. */
export function PaymentsSummary({ s, onDues }: { s: PaymentSummary | null; onDues: () => void }) {
  const diff = s ? s.month.amount - s.month.lastMonthSoFar : 0;
  const max = s ? Math.max(1, ...s.days.map((d) => d.amount)) : 1;
  const monthTotal = s ? Object.values(s.methods).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_1fr_1.4fr] gap-3">
      <div className="g-card px-5 py-4">
        <div className="text-[12.5px] text-gyment-muted">Today</div>
        <div className="mt-1 text-[26px] font-semibold tabular-nums text-gyment-text">{s ? fmtMoney(s.today.amount) : '—'}</div>
        <div className="text-[12.5px] text-gyment-muted">{s ? `${s.today.count} payment${s.today.count === 1 ? '' : 's'}` : ''}</div>
      </div>
      <div className="g-card px-5 py-4">
        <div className="text-[12.5px] text-gyment-muted">This month</div>
        <div className="mt-1 text-[26px] font-semibold tabular-nums text-gyment-text">{s ? fmtMoney(s.month.amount) : '—'}</div>
        {s && (
          <div className={`text-[12.5px] ${diff >= 0 ? 'text-[#1f8954]' : 'text-amber-700'}`}>
            {s.month.lastMonthSoFar === 0 && s.month.amount === 0 ? 'No payments yet' : `${diff >= 0 ? '+' : '−'}${fmtMoney(Math.abs(diff))} vs last month`}
          </div>
        )}
      </div>
      <button type="button" onClick={onDues} className="g-card px-5 py-4 text-left cursor-pointer hover:shadow-md transition-shadow">
        <div className="text-[12.5px] text-gyment-muted">To collect</div>
        <div className={`mt-1 text-[26px] font-semibold tabular-nums ${s && s.dues.amount > 0 ? 'text-danger' : 'text-gyment-text'}`}>{s ? fmtMoney(s.dues.amount) : '—'}</div>
        <div className="text-[12.5px] text-gyment-muted">{s ? (s.dues.members ? `${s.dues.members} member${s.dues.members === 1 ? '' : 's'} · See list` : 'All paid up') : ''}</div>
      </button>
      <div className="g-card px-5 py-4">
        <div className="flex items-center justify-between text-[12.5px] text-gyment-muted">
          <span>Last 14 days</span>
          <span>This month by method</span>
        </div>
        <div className="mt-2 flex items-end gap-[3px] h-12">
          {(s?.days ?? Array.from({ length: 14 }, (_, i) => ({ date: String(i), amount: 0 }))).map((d) => (
            <span key={d.date} title={s ? `${d.date}: ${fmtMoney(d.amount)}` : ''} className="flex-1 h-full flex items-end">
              <motion.span initial={{ height: 0 }} animate={{ height: `${d.amount ? Math.max(12, (d.amount / max) * 100) : 6}%` }} className={`w-full rounded-[3px] ${d.amount ? 'bg-[#2fae68]' : 'bg-gyment-text/[0.08]'}`} />
            </span>
          ))}
        </div>
        <div className="mt-3 flex h-2 rounded-full overflow-hidden bg-gyment-text/[0.06]">
          {monthTotal > 0 && PAY_METHODS.map((m) => (s!.methods[m.value] ? <span key={m.value} className={METHOD_TONE[m.value]} style={{ width: `${(s!.methods[m.value] / monthTotal) * 100}%` }} /> : null))}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-gyment-muted">
          {PAY_METHODS.filter((m) => s?.methods[m.value]).map((m) => (
            <span key={m.value} className="inline-flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${METHOD_TONE[m.value]}`} />
              {m.label} {fmtMoney(s!.methods[m.value])}
            </span>
          ))}
          {!monthTotal && <span>No payments this month</span>}
        </div>
      </div>
    </div>
  );
}
