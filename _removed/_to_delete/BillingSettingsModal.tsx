'use client';

import React, { useEffect, useState } from 'react';
import { App } from 'antd';
import { ModalShell, modalField, modalFieldError, modalLabel, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { subscriptionsApi } from '@/lib/api/superadmin/subscriptions.api';
import type { BillingSettings } from '@/types/subscription';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved?: (s: BillingSettings) => void;
}

const UPI_RE = /^[\w.\-]{2,}@[a-zA-Z]{2,}$/;

function Stepper({ value, onChange, min, max, unit }: { value: number; onChange: (v: number) => void; min: number; max: number; unit: string }) {
  const btn = 'w-9 h-9 rounded-full border border-primary/15 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] text-[16px] text-gyment-text cursor-pointer disabled:opacity-40 hover:border-primary/40 transition-colors';
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} aria-label="Decrease">−</button>
      <div className="min-w-[72px] text-center text-[15px] font-semibold text-gyment-text tabular-nums">
        {value} <span className="text-[12px] font-normal text-gyment-muted">{unit}</span>
      </div>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} aria-label="Increase">+</button>
    </div>
  );
}

/** Grace period, reminder window and where gyms should pay. */
export function BillingSettingsModal({ open, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [s, setS] = useState<BillingSettings>({ graceDays: 7, dueSoonDays: 7, upiId: '', payeeName: '', bankDetails: '' });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [upiError, setUpiError] = useState('');

  useEffect(() => {
    if (open) {
      setUpiError('');
      setLoading(true);
      subscriptionsApi
        .getBillingSettings()
        .then((r) => r.status && r.data && setS({ ...r.data, upiId: r.data.upiId ?? '', payeeName: r.data.payeeName ?? '', bankDetails: r.data.bankDetails ?? '' }))
        .catch(() => message.error('Could not load billing settings'))
        .finally(() => setLoading(false));
    }
  }, [open, message]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const upi = (s.upiId ?? '').trim();
    if (upi && !UPI_RE.test(upi)) {
      setUpiError('Looks invalid — e.g. gyment@okaxis');
      return;
    }
    try {
      setSaving(true);
      const r = await subscriptionsApi.saveBillingSettings({ ...s, upiId: upi || null });
      if (r.status && r.data) {
        message.success('Billing settings saved');
        onSaved?.(r.data);
        onClose();
      }
    } catch (err: any) {
      message.error(err?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={520}
      title="Billing settings"
      subtitle="How long gyms get to pay, and where they pay you."
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn} disabled={saving}>Cancel</button>
          <button type="submit" form="billing-settings-form" className={modalPrimaryBtn} disabled={saving || loading}>
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </>
      }
    >
      <form id="billing-settings-form" onSubmit={save} className={`space-y-4 ${loading ? 'opacity-60 pointer-events-none' : ''}`} noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] p-3.5">
            <div className="text-[13px] font-semibold text-gyment-text">Grace period</div>
            <p className="m-0 mt-0.5 mb-3 text-[12px] text-gyment-muted">Gym keeps working after the due date.</p>
            <Stepper value={s.graceDays} min={0} max={60} unit="days" onChange={(v) => setS({ ...s, graceDays: v })} />
          </div>
          <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] p-3.5">
            <div className="text-[13px] font-semibold text-gyment-text">Renewal reminder</div>
            <p className="m-0 mt-0.5 mb-3 text-[12px] text-gyment-muted">Show “due soon” this early.</p>
            <Stepper value={s.dueSoonDays} min={1} max={30} unit="days" onChange={(v) => setS({ ...s, dueSoonDays: v })} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="bs-upi" className={modalLabel}>UPI ID</label>
            <input
              id="bs-upi"
              value={s.upiId ?? ''}
              onChange={(e) => {
                setS({ ...s, upiId: e.target.value });
                setUpiError('');
              }}
              className={`${modalField} ${upiError ? modalFieldError : ''}`}
              placeholder="gyment@okaxis"
            />
            {upiError && <p className="m-0 mt-1 text-[12px] text-danger">{upiError}</p>}
          </div>
          <div>
            <label htmlFor="bs-payee" className={modalLabel}>Payee name</label>
            <input id="bs-payee" value={s.payeeName ?? ''} onChange={(e) => setS({ ...s, payeeName: e.target.value })} className={modalField} placeholder="Gyment Technologies" />
          </div>
        </div>
        <div>
          <label htmlFor="bs-bank" className={modalLabel}>
            Bank details <span className="font-normal text-gyment-muted">(shown to gyms)</span>
          </label>
          <textarea
            id="bs-bank"
            rows={3}
            value={s.bankDetails ?? ''}
            onChange={(e) => setS({ ...s, bankDetails: e.target.value })}
            className={`${modalField} h-auto py-2.5 resize-none`}
            placeholder={'A/C 1234567890 · IFSC HDFC0001234\nHDFC Bank, Chennai'}
          />
        </div>
      </form>
    </ModalShell>
  );
}
