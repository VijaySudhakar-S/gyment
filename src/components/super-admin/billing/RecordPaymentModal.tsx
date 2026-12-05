'use client';

import React, { useMemo, useState } from 'react';
import { DateField } from '@/components/shared/DateField';
import dayjs from 'dayjs';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Receipt } from 'lucide-react';
import { ModalShell, modalField, modalFieldError, modalLabel, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { subscriptionsApi } from '@/lib/api/superadmin/subscriptions.api';
import type { PaymentMethod } from '@/types/subscription';
import { METHOD_META, MethodPicker, PaidBar, fmtDate, fmtMoney, todayIST } from './BillingKit';
import type { PayableInvoice } from '@/types/modals';
import type { RecordPaymentModalProps, PaymentFormErrors } from '@/types/modals';

export type { PayableInvoice };

export function RecordPaymentModal({ open, onClose, invoice, onSuccess }: RecordPaymentModalProps) {
  const { message } = App.useApp();
  const due = Math.max(0, Number(invoice?.amountDue ?? (invoice ? invoice.price - (invoice.amountPaid ?? 0) : 0)));
  const paid = Number(invoice?.amountPaid ?? 0);

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(todayIST());
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<PaymentFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ receiptNo: string; amount: number; fullyPaid: boolean; remaining: number } | null>(null);

  // Reset only when the modal opens (not when the invoice refreshes after a payment)
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setAmount(due ? String(due) : '');
      setMethod('UPI');
      setReference('');
      setPaidAt(todayIST());
      setNote('');
      setErrors({});
      setReceipt(null);
    }
  }

  const meta = METHOD_META[method];
  const amt = Number(amount);
  const after = useMemo(() => (Number.isFinite(amt) ? Math.max(0, due - amt) : due), [amt, due]);

  const validate = (): PaymentFormErrors => {
    const e: PaymentFormErrors = {};
    if (!amount.trim() || !Number.isFinite(amt) || amt <= 0) e.amount = 'Enter the amount received';
    else if (Math.abs(amt * 100 - Math.round(amt * 100)) > 1e-6) e.amount = 'At most 2 decimal places';
    else if (amt > due + 1e-9) e.amount = `More than what’s owed (${fmtMoney(due)})`;
    if (meta.needsRef && !reference.trim()) e.reference = `${meta.refLabel} is required`;
    if (!paidAt) e.paidAt = 'Pick the date';
    else if (paidAt > todayIST()) e.paidAt = 'Can’t be in the future';
    return e;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!invoice) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      setSubmitting(true);
      const res = await subscriptionsApi.recordPayment(invoice.id, {
        amount: amt,
        method,
        reference: reference.trim() || undefined,
        paidAt: new Date(`${paidAt}T12:00:00+05:30`).toISOString(),
        note: note.trim() || undefined,
      });
      if (res.status && res.data) {
        setReceipt({ receiptNo: res.data.payment.receiptNo, amount: res.data.payment.amount, fullyPaid: res.data.paymentStatus === 'PAID', remaining: Math.max(0, due - amt) });
        onSuccess?.();
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to record payment';
      if (/reference/i.test(msg)) setErrors({ reference: msg });
      else if (/amount|owed/i.test(msg)) setErrors({ amount: msg });
      else message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const quick = [
    { label: 'Full due', v: due },
    { label: 'Half', v: Math.round((due / 2) * 100) / 100 },
  ].filter((q) => q.v > 0);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={540}
      title={receipt ? 'Payment recorded' : 'Record payment'}
      subtitle={invoice ? `${invoice.gymName} · ${invoice.invoiceNo ?? 'Invoice'}` : undefined}
      footer={
        receipt ? (
          <button type="button" onClick={onClose} className={modalPrimaryBtn}>
            Done
          </button>
        ) : (
          <>
            <button type="button" onClick={onClose} className={modalCancelBtn} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" form="record-payment-form" className={modalPrimaryBtn} disabled={submitting || due <= 0}>
              <Receipt className="w-4 h-4" />
              {submitting ? 'Saving…' : `Record ${Number.isFinite(amt) && amt > 0 ? fmtMoney(amt) : 'payment'}`}
            </button>
          </>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {receipt ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-4 flex flex-col items-center text-center"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 18, delay: 0.05 }}
              className="w-14 h-14 rounded-full bg-[linear-gradient(135deg,#35c477,#1f8954)] flex items-center justify-center text-white"
            >
              <Check className="w-7 h-7" strokeWidth={2.5} />
            </motion.div>
            <div className="mt-4 text-[22px] font-semibold tracking-tight text-gyment-text tabular-nums">{fmtMoney(receipt.amount)}</div>
            <div className="mt-1 text-[13px] text-gyment-muted">
              Receipt <span className="font-semibold text-gyment-text">{receipt.receiptNo}</span>
            </div>
            <div className={`mt-4 rounded-full px-3 py-1 text-[12px] font-semibold ${receipt.fullyPaid ? 'bg-primary-light text-primary-dark' : 'bg-sky-50 text-sky-700'}`}>
              {receipt.fullyPaid ? 'Invoice fully paid' : `Part payment · ${fmtMoney(receipt.remaining)} still due`}
            </div>
          </motion.div>
        ) : (
          <motion.form key="form" id="record-payment-form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4" noValidate>
            {invoice && (
              <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-gyment-text truncate">
                      {invoice.planName} · {invoice.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'}
                    </div>
                    <div className="text-[12px] text-gyment-muted">
                      {fmtDate(invoice.startDate)} → {fmtDate(invoice.renewalDate)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] uppercase tracking-wide text-gyment-muted">Due</div>
                    <div className="text-[18px] font-semibold text-gyment-text tabular-nums leading-tight">{fmtMoney(due)}</div>
                  </div>
                </div>
                <div className="mt-3">
                  <PaidBar paid={paid} total={invoice.price} />
                  <div className="mt-1.5 flex justify-between text-[11.5px] text-gyment-muted tabular-nums">
                    <span>Paid {fmtMoney(paid)}</span>
                    <span>Total {fmtMoney(invoice.price)}</span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="pay-amount" className={modalLabel}>Amount received</label>
                <div className="flex gap-1.5 mb-1.5">
                  {quick.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => {
                        setAmount(String(q.v));
                        setErrors((x) => ({ ...x, amount: undefined }));
                      }}
                      className={`h-6 px-2.5 rounded-full text-[11.5px] font-semibold cursor-pointer transition-colors ${
                        Number(amount) === q.v ? 'bg-primary text-white' : 'bg-primary-light/70 text-primary-dark hover:bg-primary-light'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted text-[14px]">₹</span>
                <input
                  id="pay-amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value.replace(/[^\d.]/g, ''));
                    setErrors((x) => ({ ...x, amount: undefined }));
                  }}
                  className={`${modalField} pl-7 font-semibold tabular-nums ${errors.amount ? modalFieldError : ''}`}
                  placeholder="0"
                  autoFocus
                />
              </div>
              {errors.amount ? (
                <p className="m-0 mt-1 text-[12px] text-danger">{errors.amount}</p>
              ) : (
                Number.isFinite(amt) && amt > 0 && amt < due && (
                  <p className="m-0 mt-1 text-[12px] text-sky-700 dark:text-sky-300">Part payment — {fmtMoney(after)} will remain due.</p>
                )
              )}
            </div>

            <div>
              <span className={modalLabel}>Method</span>
              <MethodPicker
                value={method}
                onChange={(m) => {
                  setMethod(m);
                  setErrors((x) => ({ ...x, reference: undefined }));
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-3">
              <div>
                <label htmlFor="pay-ref" className={modalLabel}>{meta.refLabel}</label>
                <input
                  id="pay-ref"
                  value={reference}
                  maxLength={100}
                  onChange={(e) => {
                    setReference(e.target.value);
                    setErrors((x) => ({ ...x, reference: undefined }));
                  }}
                  className={`${modalField} ${errors.reference ? modalFieldError : ''}`}
                  placeholder={meta.refPlaceholder}
                />
                {errors.reference && <p className="m-0 mt-1 text-[12px] text-danger">{errors.reference}</p>}
              </div>
              <div>
                <label htmlFor="pay-date" className={modalLabel}>Received on</label>
                <DateField
                  id="pay-date"
                  value={paidAt}
                  max={todayIST()}
                  min={dayjs(todayIST()).subtract(365, 'day').format('YYYY-MM-DD')}
                  presets={[{ label: 'Today', value: todayIST() }, { label: 'Yesterday', value: dayjs(todayIST()).subtract(1, 'day').format('YYYY-MM-DD') }]}
                  onChange={(v) => {
                    setPaidAt(v);
                    setErrors((x) => ({ ...x, paidAt: undefined }));
                  }}
                  error={!!errors.paidAt}
                />
                {errors.paidAt && <p className="m-0 mt-1 text-[12px] text-danger">{errors.paidAt}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="pay-note" className={modalLabel}>
                Note <span className="font-normal text-gyment-muted">(optional)</span>
              </label>
              <input id="pay-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className={modalField} placeholder="Anything worth remembering" />
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </ModalShell>
  );
}
