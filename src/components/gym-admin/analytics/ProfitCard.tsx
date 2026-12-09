'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { expensesApi } from '@/lib/api/gymadmin/expenses.api';
import { fmtMoney, shortMoney } from '@/lib/formatters';

/** Owner-only: money in vs money out and profit for the last 6 months. */
export function ProfitCard() {
  const api = useApi(() => expensesApi.trend(6), []);
  const t = api.data;
  const max = Math.max(1, ...(t ?? []).flatMap((m) => [m.moneyIn, m.moneyOut]));
  const total = (t ?? []).reduce((a, m) => a + m.profit, 0);
  return (
    <section className="g-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="m-0 text-[16px] font-semibold text-gyment-text">Profit per month</h3>
          <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">Money from members minus what you spent</p>
        </div>
        <div className="text-right">
          <div className="text-[12px] text-gyment-muted">Last 6 months</div>
          <div className={`text-[17px] font-semibold tabular-nums ${total >= 0 ? 'text-[#1f8954] dark:text-[#6fe0a0]' : 'text-red-600'}`}>{t ? `${total < 0 ? '−' : ''}${fmtMoney(Math.abs(total))}` : '—'}</div>
        </div>
      </div>
      {!t ? (
        <div className="mt-6 h-[180px] flex items-end gap-4">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="g-bone flex-1 h-[60%]" />)}</div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-6 gap-2 sm:gap-4 items-end h-[170px]">
            {t.map((m, i) => (
              <div key={m.label} className="h-full flex flex-col justify-end items-center gap-1.5" title={`${m.label}: in ${fmtMoney(m.moneyIn)}, out ${fmtMoney(m.moneyOut)}, profit ${fmtMoney(m.profit)}`}>
                <span className={`text-[11px] font-semibold tabular-nums ${m.profit >= 0 ? 'text-[#1f8954] dark:text-[#6fe0a0]' : 'text-red-600'}`}>{m.moneyIn || m.moneyOut ? `${m.profit < 0 ? '−' : ''}${shortMoney(Math.abs(m.profit))}` : ''}</span>
                <div className="w-full flex-1 flex items-end justify-center gap-1">
                  <motion.span initial={{ height: 0 }} animate={{ height: `${(m.moneyIn / max) * 100}%` }} transition={{ delay: i * 0.05, duration: 0.5 }} className="w-[40%] max-w-[22px] rounded-md bg-[#2fae68]" />
                  <motion.span initial={{ height: 0 }} animate={{ height: `${(m.moneyOut / max) * 100}%` }} transition={{ delay: i * 0.05 + 0.05, duration: 0.5 }} className="w-[40%] max-w-[22px] rounded-md bg-orange-400" />
                </div>
                <span className={`text-[11.5px] ${i === t.length - 1 ? 'font-semibold text-gyment-text' : 'text-gyment-muted'}`}>{m.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-gyment-muted">
            <span className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#2fae68]" /> Money in</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-orange-400" /> Money out</span>
            </span>
            <Link href="/gym-admin/expenses" className="font-semibold !text-[#1f8954] inline-flex items-center gap-1">Add or see expenses <ArrowRight className="w-3.5 h-3.5" /></Link>
          </div>
        </>
      )}
    </section>
  );
}
