'use client';

import React, { useEffect, useState } from 'react';
import { App } from 'antd';
import { AlertTriangle, Gift } from 'lucide-react';
import { ModalShell, modalField, modalFieldError, modalLabel, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import type { ReasonModalProps } from '@/types/modals';


const PRESETS = {
  void: ['Entered twice', 'Wrong amount', 'Wrong gym', 'Payment bounced'],
  waive: ['Goodwill', 'Free month (promo)', 'Service issue credit', 'Partner gym'],
  cancel: ['Gym closed', 'Switched to another software', 'Entered by mistake', 'Not paying'],
};

const COPY = {
  void: {
    cta: 'Void payment',
    note: 'The payment stays in history, marked voided. The invoice balance is recalculated and the gym may go back to overdue.',
  },
  waive: {
    cta: 'Waive invoice',
    note: 'The invoice will owe ₹0 and count as zero revenue. Any part payment already received stays recorded.',
  },
  cancel: {
    cta: 'Cancel subscription',
    note: 'Payments already recorded stay. Any unpaid balance stops counting as outstanding. If nothing else is running for this gym, it is suspended.',
  },
};

/** Shared confirm-with-reason dialog for voiding a payment or waiving an invoice. */
export function ReasonModal({ open, onClose, kind, title, subtitle, summary, onConfirm }: ReasonModalProps) {
  const { message } = App.useApp();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const danger = kind !== 'waive';
  const Icon = danger ? AlertTriangle : Gift;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Enter a reason (at least 3 characters)');
      return;
    }
    try {
      setBusy(true);
      await onConfirm(reason.trim());
      onClose();
    } catch (err: any) {
      message.error(err?.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={460}
      title={title}
      subtitle={subtitle}
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn} disabled={busy}>
            Keep it
          </button>
          <button
            type="submit"
            form="reason-form"
            disabled={busy}
            className={danger ? `${modalPrimaryBtn} !bg-danger hover:!bg-danger/90` : modalPrimaryBtn}
          >
            {busy ? 'Saving…' : COPY[kind].cta}
          </button>
        </>
      }
    >
      <form id="reason-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className={`flex gap-3 rounded-2xl p-3.5 border ${danger ? 'border-danger/20 bg-danger/[0.05]' : 'border-primary/15 bg-primary-light/40 dark:bg-primary/10'}`}>
          <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${danger ? 'bg-danger/10 text-danger' : 'bg-primary/15 text-primary-dark dark:text-primary'}`}>
            <Icon className="w-[18px] h-[18px]" />
          </div>
          <div className="text-[13px] text-gyment-text leading-relaxed">
            {summary}
            <p className="m-0 mt-1 text-[12px] text-gyment-muted">
              {COPY[kind].note}
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="reason" className={modalLabel}>Reason</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {PRESETS[kind].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setReason(p);
                  setError('');
                }}
                className={`h-7 px-3 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
                  reason === p ? 'bg-primary text-white' : 'bg-white/70 dark:bg-white/[0.05] border border-primary/15 text-gyment-text hover:border-primary/40'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <textarea
            id="reason"
            rows={2}
            value={reason}
            maxLength={500}
            onChange={(e) => {
              setReason(e.target.value);
              setError('');
            }}
            className={`${modalField} h-auto py-2.5 resize-none ${error ? modalFieldError : ''}`}
            placeholder="Saved in the audit log"
          />
          {error && <p className="m-0 mt-1 text-[12px] text-danger">{error}</p>}
        </div>
      </form>
    </ModalShell>
  );
}
