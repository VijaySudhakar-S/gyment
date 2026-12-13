'use client';

import React, { useEffect, useState } from 'react';
import { App, DatePicker, Modal } from 'antd';
import dayjs from 'dayjs';
import { motion } from 'framer-motion';
import { Copy } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { dealersApi } from '@/lib/api/superadmin/dealers.api';
import type { DealerStatusT, PayoutDue } from '@/types/dealer';

export const inr = (v: number) => `₹${(Math.round(v * 100) / 100).toLocaleString('en-IN')}`;

export const STATUS_LOOK: Record<DealerStatusT, { label: string; cls: string }> = {
  PENDING: { label: 'New application', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' },
  ACTIVE: { label: 'Active', cls: 'bg-primary/12 text-primary-dark dark:text-primary' },
  REJECTED: { label: 'Rejected', cls: 'bg-gyment-text/[0.07] text-gyment-muted' },
  SUSPENDED: { label: 'Paused', cls: 'bg-red-500/10 text-red-600' },
};

export function StatusPill({ s }: { s: DealerStatusT }) {
  return <span className={`h-6 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center whitespace-nowrap ${STATUS_LOOK[s].cls}`}>{STATUS_LOOK[s].label}</span>;
}

/** Simple sliding tabs. */
export function Tabs<T extends string>({ id, value, onChange, tabs }: { id: string; value: T; onChange: (v: T) => void; tabs: { value: T; label: React.ReactNode }[] }) {
  return (
    <div className="g-card !rounded-2xl p-1.5 flex gap-1 w-full overflow-x-auto [scrollbar-width:none]">
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <button key={t.value} type="button" onClick={() => onChange(t.value)} className={`relative shrink-0 sm:flex-1 h-10 px-4 rounded-xl text-[13.5px] font-semibold cursor-pointer ${on ? 'text-white' : 'text-gyment-muted hover:text-gyment-text'}`}>
            {on && <motion.span layoutId={`tabs-${id}`} transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-xl bg-gradient-to-b from-[#2fae68] to-[#1f8954]" />}
            <span className="relative whitespace-nowrap">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** TDS hint: 5% once a partner's commission crosses ₹15,000 in a financial year (sec. 194H — confirm with your CA). */
export const tdsHint = (p: PayoutDue) => (p.paidThisYear + p.amount > 15000 ? Math.round(p.amount * 0.05) : 0);

/** "You sent the money" → record the UPI reference and mark the commissions paid. */
export function PayModal({ due, onClose, onDone }: { due: PayoutDue | null; onClose: () => void; onDone: () => void }) {
  const { message } = App.useApp();
  const [reference, setReference] = useState('');
  const [method, setMethod] = useState('UPI');
  const [tds, setTds] = useState('0');
  const [paidAt, setPaidAt] = useState(dayjs().format('YYYY-MM-DD'));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!due) return;
    const t = setTimeout(() => {
      setReference('');
      setMethod('UPI');
      setTds(String(tdsHint(due)));
      setPaidAt(dayjs().format('YYYY-MM-DD'));
      setErr(null);
    }, 0);
    return () => clearTimeout(t);
  }, [due]);

  if (!due) return null;
  const net = Math.max(0, due.amount - (Number(tds) || 0));
  const save = async () => {
    setErr(null);
    setBusy(true);
    try {
      const r = await dealersApi.pay(due.dealerId, { reference: reference.trim(), method, tds: Number(tds) || 0, paidAt });
      message.success(`Payout of ${inr(r.data?.net ?? net)} saved for ${due.name}`);
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const input = 'w-full h-10 px-3 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[14px] text-gyment-text outline-none focus:border-primary';
  return (
    <Modal open onCancel={onClose} footer={null} centered title={`Pay ${due.name}`} destroyOnHidden>
      <ol className="m-0 pl-5 space-y-1 text-[13px] text-gyment-muted">
        <li>Send <b className="text-gyment-text">{inr(net)}</b> from your phone (GPay / PhonePe) to the UPI below.</li>
        <li>Enter the transaction reference here and save.</li>
      </ol>
      <div className="mt-3 rounded-xl bg-gyment-text/[0.04] p-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[12px] text-gyment-muted">UPI ID</div>
          <div className="text-[15px] font-semibold text-gyment-text truncate">{due.upiId ?? 'Not added yet — ask the partner'}</div>
        </div>
        {due.upiId && (
          <button type="button" onClick={() => navigator.clipboard.writeText(due.upiId!).then(() => message.success('UPI ID copied'))} aria-label="Copy UPI ID" className="w-9 h-9 rounded-full hover:bg-gyment-text/[0.06] flex items-center justify-center cursor-pointer"><Copy className="w-4 h-4" /></button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="block col-span-2"><span className="text-[12.5px] text-gyment-muted">Reference number</span><input autoFocus className={`${input} mt-1`} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. 435167823411" /></label>
        <label className="block"><span className="text-[12.5px] text-gyment-muted">Paid by</span>
          <select className={`${input} mt-1`} value={method} onChange={(e) => setMethod(e.target.value)}><option value="UPI">UPI</option><option value="BANK">Bank transfer</option><option value="CASH">Cash</option></select>
        </label>
        <label className="block"><span className="text-[12.5px] text-gyment-muted">Paid on</span>
          <DatePicker className="w-full h-10 mt-1" allowClear={false} value={dayjs(paidAt)} onChange={(d) => d && setPaidAt(d.format('YYYY-MM-DD'))} disabledDate={(d) => d.isAfter(dayjs(), 'day')} format="D MMM YYYY" />
        </label>
        <label className="block col-span-2"><span className="text-[12.5px] text-gyment-muted">TDS deducted (₹)</span><input className={`${input} mt-1`} inputMode="decimal" value={tds} onChange={(e) => setTds(e.target.value.replace(/[^\d.]/g, ''))} /></label>
      </div>
      {tdsHint(due) > 0 && <p className="m-0 mt-1.5 text-[12px] text-amber-700 dark:text-amber-400">Over ₹15,000 this financial year — 5% TDS may apply (section 194H). Please confirm with your CA.</p>}
      <div className="mt-3 flex items-center justify-between rounded-xl border border-gyment-text/[0.08] px-3 py-2.5">
        <span className="text-[13px] text-gyment-muted">{due.count} item{due.count === 1 ? '' : 's'} · {inr(due.amount)}{Number(tds) > 0 ? ` − TDS ${inr(Number(tds))}` : ''}</span>
        <span className="text-[16px] font-bold text-gyment-text">{inr(net)}</span>
      </div>
      {err && <p role="alert" className="m-0 mt-2 text-[13px] text-red-600">{err}</p>}
      <div className="mt-4 flex gap-2 justify-end">
        <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl text-[14px] font-semibold text-gyment-muted hover:bg-gyment-text/[0.05] cursor-pointer">Cancel</button>
        <button type="button" disabled={busy || reference.trim().length < 4} onClick={save} className="h-10 px-5 rounded-xl bg-primary text-white text-[14px] font-semibold cursor-pointer disabled:opacity-50">Mark as paid</button>
      </div>
    </Modal>
  );
}

export const waPartner = (phone: string, text: string) => `https://wa.me/91${phone.slice(-10)}?text=${encodeURIComponent(text)}`;
export { WhatsAppIcon };
