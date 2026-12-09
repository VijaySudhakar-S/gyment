'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { Loader2 } from 'lucide-react';
import { ModalShell, Segmented, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { PAY_METHODS } from '@/constants/members';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { fmtDate, fmtMoney } from '@/lib/formatters';
import type { MemberPayMethod } from '@/types/memberships';
import { ReceiptReady } from '@/components/gym-admin/shared/ReceiptReady';
import type { CollectModalProps } from '@/types/membershipsUi';

/** Record a payment against one period's balance. */
export function CollectModal({ open, memberId, period, onClose, onDone }: CollectModalProps) {
  const { message } = App.useApp();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<MemberPayMethod>('CASH');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [doneId, setDoneId] = useState<string | null>(null);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDoneId(null);
    if (open && period) {
      setAmount(String(period.balance));
      setMethod('CASH');
      setRef('');
      setNote('');
      setError('');
    }
  }

  const balance = period?.balance ?? 0;
  const n = Number(amount || 0);
  const left = Math.max(0, balance - n);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!period) return;
    if (!(n > 0) || n > balance) return setError(`Enter an amount between ₹1 and ${fmtMoney(balance)}.`);
    try {
      setBusy(true);
      const r = await membersApi.collect(memberId, period.id, { amount: n, paymentMethod: method, paymentRef: ref.trim() || undefined, note: note.trim() || undefined });
      if (r.status) {
        onDone();
        if (r.data?.id) setDoneId(r.data.id);
        else {
          message.success(r.message || 'Payment recorded');
          onClose();
        }
      }
    } catch (err) {
      const x = err as { message?: string };
      setError(x.message || 'Could not record the payment');
    } finally {
      setBusy(false);
    }
  };

  const needsRef = PAY_METHODS.find((m) => m.value === method)?.needsRef;

  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={doneId ? 'Payment recorded' : 'Collect payment'}
      subtitle={doneId ? 'Send the member their receipt.' : period ? `${period.plan.name} · ${fmtDate(period.startDate)} – ${fmtDate(period.endDate)}` : undefined}
      width={480}
      footer={doneId ? (
        <div className="flex justify-end">
          <button type="button" className={modalPrimaryBtn} onClick={onClose}>Done</button>
        </div>
      ) : (
        <div className="flex justify-end gap-2">
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="collect-form" className={modalPrimaryBtn} disabled={busy}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Record {n > 0 ? fmtMoney(n) : 'payment'}
          </button>
        </div>
      )}
    >
      {doneId ? <ReceiptReady paymentId={doneId} /> : (
      <form id="collect-form" onSubmit={submit} noValidate className="space-y-4">
        <div className="grid grid-cols-3 gap-3 rounded-2xl bg-primary/[0.05] dark:bg-white/[0.03] p-4 text-[13px]">
          <div>
            <div className="text-gyment-muted text-[11.5px]">Billed</div>
            <div className="font-semibold tabular-nums">{fmtMoney(period?.total ?? 0)}</div>
          </div>
          <div>
            <div className="text-gyment-muted text-[11.5px]">Paid so far</div>
            <div className="font-semibold tabular-nums text-primary-dark dark:text-primary">{fmtMoney(period?.paid ?? 0)}</div>
          </div>
          <div>
            <div className="text-gyment-muted text-[11.5px]">Due</div>
            <div className="font-semibold tabular-nums text-danger">{fmtMoney(balance)}</div>
          </div>
        </div>
        <div>
          <label htmlFor="cl-amt" className={modalLabel}>
            Amount received
          </label>
          <div className="relative">
            <span className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
            <input
              id="cl-amt"
              autoFocus
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^\d.]/g, ''));
                setError('');
              }}
              className={`${modalField} !pl-8 ${error ? modalFieldError : ''}`}
            />
          </div>
          {error ? <p className="m-0 mt-1.5 text-[12px] text-danger">{error}</p> : <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">{left > 0 ? `${fmtMoney(left)} will still be due.` : 'This clears the balance.'}</p>}
        </div>
        <div>
          <span className={modalLabel}>Method</span>
          <Segmented<MemberPayMethod> id="cl-method" value={method} onChange={setMethod} options={PAY_METHODS.map((m) => ({ value: m.value, label: m.label }))} />
        </div>
        {needsRef && (
          <div>
            <label htmlFor="cl-ref" className={modalLabel}>
              Reference <span className="text-gyment-muted font-normal">(optional)</span>
            </label>
            <input id="cl-ref" value={ref} onChange={(e) => setRef(e.target.value)} className={modalField} placeholder={method === 'UPI' ? 'UPI transaction ID' : 'UTR number'} />
          </div>
        )}
        <div>
          <label htmlFor="cl-note" className={modalLabel}>
            Note <span className="text-gyment-muted font-normal">(optional)</span>
          </label>
          <input id="cl-note" value={note} onChange={(e) => setNote(e.target.value)} className={modalField} placeholder="e.g. second instalment" />
        </div>
      </form>
      )}
    </ModalShell>
  );
}
