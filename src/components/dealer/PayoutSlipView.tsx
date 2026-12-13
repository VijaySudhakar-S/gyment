'use client';

import React from 'react';
import Image from 'next/image';
import { Printer } from 'lucide-react';
import type { DealerPayoutSlip } from '@/types/dealer';

const inr = (v: number) => `₹${(Math.round(v * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/** Printable payout statement (Print → Save as PDF). Used by the partner app and super admin. */
export function PayoutSlipView({ s, backHref }: { s: DealerPayoutSlip; backHref?: string }) {
  return (
    <div className="min-h-dvh bg-[#eef3f0] print:bg-white py-6 px-4 print:p-0">
      <div className="mx-auto max-w-[760px] flex items-center justify-between mb-4 print:hidden">
        {backHref ? <a href={backHref} className="text-[14px] font-semibold !text-gyment-text">← Back</a> : <button type="button" onClick={() => history.back()} className="text-[14px] font-semibold text-gyment-text cursor-pointer">← Back</button>}
        <button type="button" onClick={() => window.print()} className="h-10 px-4 rounded-xl bg-primary text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer">
          <Printer className="w-4 h-4" /> Print / Save as PDF
        </button>
      </div>
      <article className="mx-auto max-w-[760px] bg-white text-[#14231b] rounded-2xl print:rounded-none shadow-[0_20px_50px_-30px_rgba(0,0,0,0.4)] print:shadow-none p-8 sm:p-10">
        <header className="flex items-start justify-between gap-6">
          <div className="flex items-center gap-3">
            <Image src="/gymentLogo-mark.avif" alt="" width={40} height={40} />
            <div>
              <div className="text-[18px] font-extrabold tracking-[0.03em]">{s.company.name.toUpperCase()}</div>
              <div className="text-[12px] text-[#5f6f66]">{[s.company.phone, s.company.email].filter(Boolean).join(' · ')}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[20px] font-bold">Partner payout statement</div>
            <div className="text-[12.5px] text-[#5f6f66]">No. {s.slipNo}</div>
            <div className="text-[12.5px] text-[#5f6f66]">Paid on {day(s.paidAt)}</div>
          </div>
        </header>

        <section className="mt-8 grid grid-cols-2 gap-6 text-[13px]">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5f6f66]">Paid to</div>
            <div className="mt-1 text-[15px] font-semibold">{s.partner.name}</div>
            <div>Partner code {s.partner.code}</div>
            <div>{s.partner.phone} · {s.partner.city}</div>
            <div>PAN: {s.partner.pan ?? '—'}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5f6f66]">Payment</div>
            <div className="mt-1">Method: {s.method}</div>
            {s.upiId && <div>UPI: {s.upiId}</div>}
            <div>Reference: {s.reference}</div>
            {s.note && <div>Note: {s.note}</div>}
          </div>
        </section>

        <table className="mt-8 w-full text-[13px] border-collapse">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-[0.06em] text-[#5f6f66] border-b border-[#14231b]/15">
              <th className="py-2 font-bold">Gym</th>
              <th className="py-2 font-bold">For</th>
              <th className="py-2 font-bold">Date</th>
              <th className="py-2 font-bold text-right">Gym paid</th>
              <th className="py-2 font-bold text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {s.lines.map((l, i) => (
              <tr key={i} className="border-b border-[#14231b]/[0.07]">
                <td className="py-2.5 font-medium">{l.gymName}</td>
                <td className="py-2.5">{l.what}</td>
                <td className="py-2.5">{day(l.date)}</td>
                <td className="py-2.5 text-right tabular-nums">{inr(l.base)}</td>
                <td className={`py-2.5 text-right tabular-nums font-semibold ${l.amount < 0 ? 'text-red-600' : ''}`}>{inr(l.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="mt-6 ml-auto w-full max-w-[300px] text-[13.5px]">
          <div className="flex justify-between py-1.5"><span>Commission</span><span className="tabular-nums">{inr(s.amount)}</span></div>
          <div className="flex justify-between py-1.5"><span>TDS deducted</span><span className="tabular-nums">− {inr(s.tds)}</span></div>
          <div className="flex justify-between py-2.5 mt-1 border-t-2 border-[#14231b] text-[16px] font-bold"><span>Paid to you</span><span className="tabular-nums">{inr(s.net)}</span></div>
        </section>

        <footer className="mt-10 pt-4 border-t border-[#14231b]/10 text-[11.5px] text-[#5f6f66]">
          This statement lists the commission included in this payout under the Gyment partner terms. It is computer generated and needs no signature.
          {s.tds > 0 && ' TDS deducted is deposited with the Income Tax Department against the PAN shown above.'}
        </footer>
      </article>
    </div>
  );
}
