'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { CalendarPlus } from 'lucide-react';
import { subscriptionsApi } from '@/lib/api/superadmin/subscriptions.api';
import { ModalShell, modalField, modalFieldError, modalLabel, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { fmtDate } from './BillingKit';
import type { ExtendModalProps } from '@/types/modals';


const PRESETS = [7, 15, 30];
const REASONS = ['Goodwill', 'Service downtime', 'Onboarding delay', 'Festival offer'];

/** Add free days to a running period — no invoice change. */
export function ExtendModal({ sub, onClose, onDone }: ExtendModalProps) {
  const { message } = App.useApp();
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [lastId, setLastId] = useState<string | null>(null);
  if ((sub?.id ?? null) !== lastId) {
    setLastId(sub?.id ?? null);
    setDays(7);
    setReason('');
    setError('');
  }

  const newEnd = sub ? new Date(new Date(sub.renewalDate).getTime() + days * 86_400_000) : null;

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sub) return;
    if (!Number.isInteger(days) || days < 1 || days > 90) return setError('1–90 days');
    if (reason.trim().length < 3) return setError('Enter a reason');
    try {
      setBusy(true);
      await subscriptionsApi.extend(sub.id, { days, reason: reason.trim() });
      message.success(`${sub.gymName} extended to ${fmtDate(newEnd)}`);
      onClose();
      onDone();
    } catch (err: any) {
      message.error(err?.message || 'Could not extend');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={!!sub}
      onClose={onClose}
      width={460}
      title="Extend for free"
      subtitle={sub ? `${sub.gymName} · ends ${fmtDate(sub.renewalDate)}` : undefined}
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn} disabled={busy}>Cancel</button>
          <button type="submit" form="extend-form" className={modalPrimaryBtn} disabled={busy}>
            <CalendarPlus className="w-4 h-4" /> {busy ? 'Saving…' : `Extend ${days} day${days === 1 ? '' : 's'}`}
          </button>
        </>
      }
    >
      <form id="extend-form" onSubmit={go} className="space-y-4" noValidate>
        <div>
          <span className={modalLabel}>Add</span>
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`h-9 px-4 rounded-full text-[13px] font-semibold cursor-pointer transition-colors ${days === d ? 'bg-primary text-white' : 'bg-white/70 dark:bg-white/[0.05] border border-primary/15 text-gyment-text hover:border-primary/40'}`}
              >
                {d} days
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={90}
              value={days}
              onChange={(e) => setDays(Math.max(1, Math.min(90, Math.floor(Number(e.target.value) || 1))))}
              className={`${modalField} !w-[90px]`}
              aria-label="Custom days"
            />
          </div>
          {newEnd && <p className="m-0 mt-2 text-[12.5px] text-gyment-muted">New end date: <b className="text-gyment-text">{fmtDate(newEnd)}</b>. The invoice amount doesn’t change.</p>}
        </div>
        <div>
          <label htmlFor="extend-reason" className={modalLabel}>Reason</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setReason(r);
                  setError('');
                }}
                className={`h-7 px-3 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${reason === r ? 'bg-primary text-white' : 'bg-white/70 dark:bg-white/[0.05] border border-primary/15 text-gyment-text hover:border-primary/40'}`}
              >
                {r}
              </button>
            ))}
          </div>
          <input
            id="extend-reason"
            value={reason}
            maxLength={300}
            onChange={(e) => {
              setReason(e.target.value);
              setError('');
            }}
            className={`${modalField} ${error ? modalFieldError : ''}`}
            placeholder="Saved in the audit log"
          />
          {error && <p className="m-0 mt-1 text-[12px] text-danger">{error}</p>}
        </div>
      </form>
    </ModalShell>
  );
}
