'use client';

import React, { use } from 'react';
import { Download, Loader2, Printer } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useApi } from '@/hooks/useApi';
import { apiClient } from '@/lib/api/axiosClient';
import { fmtDate, fmtMoney } from '@/lib/formatters';
import { methodName, receiptMessage } from '@/lib/share/receipt';
import { waLink } from '@/lib/share/memberMessages';
import type { ApiResponse } from '@/types/api';
import type { ReceiptData } from '@/types/receipt';

/** Printable payment receipt (A5). "Save as PDF" uses the browser's print dialog — no server cost. */
export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const api = useApi(async () => (await apiClient.get<ApiResponse<ReceiptData>>(`/api/v1/gymadmin/payments/${id}/receipt`)).data, [id]);
  const r = api.data;

  if (!r) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-[#eef3f0] text-[#16211b]">
        {api.error ? <p className="text-[14px]">{api.error.message || 'Could not load this receipt.'}</p> : <Loader2 className="w-6 h-6 animate-spin text-[#1f8954]" />}
      </main>
    );
  }

  const row = (k: string, v: React.ReactNode) => (
    <div className="flex justify-between gap-6 py-2 border-b border-[#e6ebe8] text-[13.5px]">
      <span className="text-[#6b756f]">{k}</span>
      <span className="font-medium text-right">{v}</span>
    </div>
  );

  return (
    <main className="receipt-root min-h-dvh bg-[#eef3f0] py-6 sm:py-10 px-4 text-[#16211b]" style={{ colorScheme: 'light' }}>
      <style>{`
        @page { size: A5; margin: 10mm; }
        @media print { .no-print { display: none !important; } .receipt-root { background: #fff !important; padding: 0 !important; } .receipt-card { box-shadow: none !important; border: 0 !important; } }
      `}</style>

      <div className="no-print max-w-[520px] mx-auto mb-4 flex flex-wrap gap-2 justify-center">
        <button type="button" onClick={() => window.print()} className="h-11 px-5 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer">
          <Printer className="w-4 h-4" /> Print
        </button>
        <button type="button" onClick={() => window.print()} className="h-11 px-5 rounded-xl bg-white border border-[#dfe7e2] text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer">
          <Download className="w-4 h-4" /> Save as PDF
        </button>
        <a href={waLink(r.member.phone, receiptMessage(r))} target="_blank" rel="noreferrer" className="h-11 px-5 rounded-xl bg-white border border-[#dfe7e2] text-[14px] font-semibold inline-flex items-center gap-2">
          <WhatsAppIcon className="w-4 h-4" /> Send on WhatsApp
        </a>
      </div>
      <p className="no-print text-center text-[12px] text-[#6b756f] -mt-2 mb-4">To save a PDF, choose “Save as PDF” as the printer.</p>

      <article className="receipt-card max-w-[520px] mx-auto bg-white rounded-2xl shadow-[0_20px_50px_-30px_rgba(0,0,0,0.4)] border border-[#e6ebe8] overflow-hidden">
        <header className="px-7 pt-7 pb-5 flex items-start justify-between gap-4 border-b-4 border-[#1f8954]">
          <div className="flex items-center gap-3 min-w-0">
            {r.gym.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.gym.logo} alt="" className="w-14 h-14 rounded-xl object-contain border border-[#e6ebe8]" />
            ) : (
              <span className="w-14 h-14 rounded-xl bg-[#1f8954] text-white text-[24px] font-bold flex items-center justify-center">{r.gym.name.trim()[0]?.toUpperCase()}</span>
            )}
            <div className="min-w-0">
              <h1 className="m-0 text-[19px] font-bold leading-tight">{r.gym.name}</h1>
              {r.gym.address && <p className="m-0 text-[12px] text-[#6b756f] leading-snug">{r.gym.address}</p>}
              <p className="m-0 text-[12px] text-[#6b756f]">{[r.gym.phone, r.gym.email].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[11px] font-semibold text-[#1f8954] tracking-wide">RECEIPT</div>
            <div className="text-[13px] font-semibold">{r.number}</div>
            <div className="text-[12px] text-[#6b756f]">{fmtDate(r.paidAt)}</div>
          </div>
        </header>

        <section className="px-7 py-6">
          <div className="text-[12.5px] text-[#6b756f]">Received from</div>
          <div className="text-[17px] font-semibold">{r.member.name} <span className="text-[13px] font-normal text-[#6b756f]">· {r.member.code}</span></div>
          <div className="text-[12.5px] text-[#6b756f]">{r.member.phone}</div>

          <div className="mt-5 rounded-xl bg-[#f1f8f4] px-5 py-4 flex items-center justify-between">
            <span className="text-[13px] text-[#3d6b52]">Amount received</span>
            <span className="text-[28px] font-bold text-[#1f8954] tabular-nums">{fmtMoney(r.amount)}</span>
          </div>

          <div className="mt-4">
            {row('Paid by', `${methodName(r.method)}${r.reference ? ` · ${r.reference}` : ''}`)}
            {r.plan && row('Membership', r.plan.name)}
            {r.plan && row('Period', `${fmtDate(r.plan.startDate)} – ${fmtDate(r.plan.endDate)}`)}
            {r.plan && row('Plan amount', fmtMoney(r.plan.total))}
            {r.plan && row('Paid so far', fmtMoney(r.plan.paid))}
            {r.plan && row('Balance due', r.plan.balance > 0 ? <span className="text-[#c5432e]">{fmtMoney(r.plan.balance)}</span> : <span className="text-[#1f8954]">Nil — fully paid</span>)}
            {r.receivedBy && row('Received by', r.receivedBy)}
          </div>

          {r.plan && r.plan.balance > 0 && r.gym.upiId && <p className="mt-4 mb-0 text-[12.5px]">Pay the balance by UPI to <b>{r.gym.upiId}</b></p>}
          {r.gym.paymentNote && <p className="mt-3 mb-0 text-[12px] text-[#6b756f]">{r.gym.paymentNote}</p>}
        </section>

        <footer className="px-7 py-4 bg-[#fafcfb] border-t border-[#e6ebe8] flex items-center justify-between text-[11.5px] text-[#6b756f]">
          <span>Thank you for training with us 💪</span>
          <span>Powerd by Gyment.in</span>
        </footer>
      </article>
    </main>
  );
}
