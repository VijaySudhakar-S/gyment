'use client';

import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import React from 'react';
import Link from 'next/link';
import { Printer, Receipt, Wallet } from 'lucide-react';
import { EmptyState } from '@/components/gym-admin/shared/list/ListKit';
import { useGymPayInfo } from '@/hooks/useGymPayInfo';
import { PAY_METHODS } from '@/constants/members';
import { fmtDate, fmtMoney, initials2 } from '@/lib/formatters';
import { rowReceiptText, waLink } from '@/lib/share/memberMessages';
import { openReceipt } from '@/lib/share/receipt';
import type { DueRow, PaymentRow } from '@/types/paymentsPage';

const METHOD_CHIP: Record<string, string> = {
  CASH: 'bg-primary/10 text-primary-dark',
  UPI: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10',
  CARD: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10',
  BANK_TRANSFER: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10',
};
const methodLabel = (m: string) => PAY_METHODS.find((x) => x.value === m)?.label ?? m;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};
const iconBtn = 'w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer';

export function ReceivedList({ items, gymName, compact = false }: { items: PaymentRow[]; gymName: string; compact?: boolean }) {
  if (!items.length) return <EmptyState icon={Receipt} title="No payments here" body="Try another date range or method." />;
  return (
    <ul className="g-stagger m-0 p-0 list-none divide-y divide-gyment-text/[0.06]">
      {items.map((p) => {
        const r = { ...p, gymName };
        return (
          <li key={p.id} className="py-3 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-1">
            <span className="w-10 h-10 rounded-full bg-primary/10 text-primary-dark flex items-center justify-center text-[13px] font-semibold shrink-0">{initials2(p.memberName, '?')}</span>
            <div className="min-w-0 flex-1">
              <Link href={`/gym-admin/members/${p.memberId}`} className="text-[14px] font-semibold text-gyment-text hover:underline">{p.memberName}</Link>
              <div className="text-[12.5px] text-gyment-muted truncate">{compact ? `${when(p.paidAt)} · ${methodLabel(p.method)}` : `${p.plan ?? 'Payment'} · ${p.invoiceNumber}`}</div>
            </div>
            {!compact && <span className="text-[12.5px] text-gyment-muted w-[120px] shrink-0 tabular-nums">{when(p.paidAt)}</span>}
            <span className={`${compact ? 'hidden' : 'inline-flex'} h-7 px-2.5 rounded-full items-center text-[12px] font-semibold shrink-0 ${METHOD_CHIP[p.method]}`}>{methodLabel(p.method)}</span>
            <span className="w-[96px] text-right text-[15px] font-semibold tabular-nums text-gyment-text shrink-0">{fmtMoney(p.amount)}</span>
            <span className="flex items-center gap-0.5 shrink-0">
              <button type="button" title="Print receipt" aria-label="Print receipt" onClick={() => openReceipt(p.id)} className={`${iconBtn} text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05]`}>
                <Printer className="w-4 h-4" />
              </button>
              <a title="Send receipt on WhatsApp" aria-label="Send receipt on WhatsApp" href={waLink(p.phone, rowReceiptText(r))} target="_blank" rel="noreferrer" className={`${iconBtn} text-[#1f8954] hover:bg-primary/10`}>
                <WhatsAppIcon className="w-4 h-4" />
              </a>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function DuesList({ items, gymName, onCollect, canCollect }: { items: DueRow[]; gymName: string; onCollect: (d: DueRow) => void; canCollect: boolean }) {
  const { upiId: upi } = useGymPayInfo();
  if (!items.length) return <EmptyState icon={Wallet} title="Everyone’s paid up 🎉" body="No member owes money right now." />;
  return (
    <ul className="g-stagger m-0 p-0 list-none divide-y divide-gyment-text/[0.06]">
      {items.map((d) => (
        <li key={d.periodId} className="py-3 grid grid-cols-[40px_minmax(0,1fr)_auto] sm:flex sm:flex-nowrap items-center gap-x-3 sm:gap-x-4 gap-y-2">
          <span className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center text-[13px] font-semibold shrink-0">{initials2(d.memberName, '?')}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Link href={`/gym-admin/members/${d.memberId}`} className="text-[14px] font-semibold text-gyment-text hover:underline">{d.memberName}</Link>
            </div>
            <div className="text-[12.5px] truncate">
              <span className="text-gyment-muted">{d.plan.name} · </span>
              {d.overdue ? <span className="text-red-600 font-medium">Plan ended {ago(d.endDate)}</span> : <span className="text-gyment-muted">Plan ends {fmtDate(d.endDate)}</span>}
            </div>
          </div>
          <div className="col-start-2 row-start-2 sm:w-[150px] shrink-0">
            <div className="h-1.5 rounded-full bg-gyment-text/[0.07] overflow-hidden"><span className="block h-full bg-amber-400" style={{ width: `${d.total ? (d.paid / d.total) * 100 : 0}%` }} /></div>
            <div className="mt-1 text-[11.5px] text-gyment-muted tabular-nums">{fmtMoney(d.paid)} of {fmtMoney(d.total)} paid</div>
          </div>
          <span className="col-start-3 row-start-1 sm:w-[96px] text-right text-[15px] font-semibold tabular-nums text-danger shrink-0">{fmtMoney(d.balance)}</span>
          <span className="col-start-3 row-start-2 justify-end flex items-center gap-1.5 shrink-0">
            <a
              title="Remind on WhatsApp"
              aria-label="Remind on WhatsApp"
              href={waLink(d.phone, `Hi ${d.memberName.split(' ')[0]}, this is ${gymName}. ${fmtMoney(d.balance)} is pending on your ${d.plan.name} membership. You can pay at the front desk or by UPI${upi ? ` to ${upi}` : ''}. Thank you!`)}
              target="_blank"
              rel="noreferrer"
              className={`${iconBtn} text-[#1f8954] hover:bg-primary/10`}
            >
              <WhatsAppIcon className="w-4 h-4" />
            </a>
            {canCollect && (
              <button type="button" onClick={() => onCollect(d)} className="h-9 px-4 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13px] font-semibold cursor-pointer">
                Collect
              </button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
