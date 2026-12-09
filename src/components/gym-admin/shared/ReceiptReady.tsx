'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Check, Printer } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useApi } from '@/hooks/useApi';
import { apiClient } from '@/lib/api/axiosClient';
import { fmtMoney } from '@/lib/formatters';
import { waLink } from '@/lib/share/memberMessages';
import { openReceipt, receiptMessage } from '@/lib/share/receipt';
import type { ApiResponse } from '@/types/api';
import type { ReceiptData } from '@/types/receipt';

/** Shown right after money is recorded: send the receipt on WhatsApp or print/PDF it. */
export function ReceiptReady({ paymentId }: { paymentId: string }) {
  const api = useApi(async () => (await apiClient.get<ApiResponse<ReceiptData>>(`/api/v1/gymadmin/payments/${paymentId}/receipt`)).data, [paymentId]);
  const r = api.data;
  return (
    <div className="text-center py-2">
      <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 18 }} className="mx-auto w-16 h-16 rounded-full bg-[#2fae68]/15 text-[#1f8954] flex items-center justify-center">
        <Check className="w-8 h-8 stroke-[3]" />
      </motion.span>
      <div className="mt-3 text-[20px] font-semibold text-gyment-text">{r ? `${fmtMoney(r.amount)} received` : 'Payment recorded'}</div>
      <div className="text-[13px] text-gyment-muted">{r ? `Receipt ${r.number} · ${r.member.name}` : ' '}</div>
      {r?.plan && <div className="mt-1 text-[13px]">{r.plan.balance > 0 ? <span className="text-danger">{fmtMoney(r.plan.balance)} still due</span> : <span className="text-[#1f8954]">Fully paid ✓</span>}</div>}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <a aria-disabled={!r} href={r ? waLink(r.member.phone, receiptMessage(r)) : undefined} target="_blank" rel="noreferrer" className={`h-12 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] !text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 ${r ? '' : 'opacity-50 pointer-events-none'}`}>
          <WhatsAppIcon className="w-5 h-5" color="#fff" /> Send receipt
        </a>
        <button type="button" onClick={() => openReceipt(paymentId)} className="h-12 rounded-xl border border-gyment-text/10 text-[14px] font-semibold text-gyment-text inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-gyment-text/[0.03]">
          <Printer className="w-4 h-4" /> Print / PDF
        </button>
      </div>
    </div>
  );
}
