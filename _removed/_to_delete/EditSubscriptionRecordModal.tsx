'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { Check, Info } from 'lucide-react';
import dayjs from 'dayjs';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { subscriptionsApi, SubscriptionItem } from '@/lib/api/superadmin/subscriptions.api';
import { ModalShell, Segmented, modalField, modalFieldError, modalLabel, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { fmtDate, fmtMoney } from '@/components/super-admin/billing/BillingKit';

interface EditSubscriptionRecordModalProps {
  open: boolean;
  onClose: () => void;
  subscription: SubscriptionItem | null;
  onSuccess: () => void;
}

type Cycle = 'MONTHLY' | 'YEARLY';
type Errors = Partial<Record<'plan' | 'start' | 'end' | 'price', string>>;

const ymd = (d: string | Date) => dayjs(d).format('YYYY-MM-DD');

/**
 * Correct a billing period that was entered wrongly (dates, amount, plan, note).
 * Status is not editable here — use Renew, Upgrade, Cancel, Suspend/Activate.
 */
export const EditSubscriptionRecordModal: React.FC<EditSubscriptionRecordModalProps> = ({ open, onClose, subscription: sub, onSuccess }) => {
  const { message } = App.useApp();
  const [plans, setPlans] = useState<PlanData[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  const [planId, setPlanId] = useState('');
  const [cycle, setCycle] = useState<Cycle>('MONTHLY');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');

  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && sub) {
      setPlanId(sub.planId);
      setCycle(sub.billingCycle);
      setStart(ymd(sub.startDate));
      setEnd(ymd(sub.renewalDate));
      setPrice(String(sub.price));
      setNotes(sub.notes ?? '');
      setErrors({});
    }
  }

  useEffect(() => {
    if (open) {
      plansApi
        .getAll()
        .then((r) => r.status && Array.isArray(r.data) && setPlans(r.data))
        .catch(() => undefined);
    }
  }, [open]);

  const paid = Number(sub?.amountPaid ?? 0);
  const priceNum = Number(price);
  const plan = plans.find((p) => p.id === planId);
  const listPrice = plan ? Number(cycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice) : null;
  const visiblePlans = useMemo(() => plans.filter((p) => p.isActive || p.id === sub?.planId), [plans, sub]);

  const changes = useMemo(() => {
    if (!sub) return [] as string[];
    const c: string[] = [];
    if (planId !== sub.planId) c.push('plan');
    if (cycle !== sub.billingCycle) c.push('cycle');
    if (start !== ymd(sub.startDate)) c.push('start');
    if (end !== ymd(sub.renewalDate)) c.push('end');
    if (priceNum !== Number(sub.price)) c.push('amount');
    if ((notes || '') !== (sub.notes || '')) c.push('note');
    return c;
  }, [sub, planId, cycle, start, end, priceNum, notes]);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!planId) e.plan = 'Choose a plan';
    if (!start) e.start = 'Pick a date';
    if (!end) e.end = 'Pick a date';
    else if (start && end <= start) e.end = 'Must be after the start';
    if (!price.trim() || !Number.isFinite(priceNum) || priceNum < 0) e.price = 'Enter a valid amount';
    else if (priceNum < paid) e.price = `Can’t be below what’s been paid (${fmtMoney(paid)})`;
    return e;
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!sub) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    if (!changes.length) return onClose();
    try {
      setSaving(true);
      const res = await subscriptionsApi.updateRecord(sub.id, {
        planId: changes.includes('plan') ? planId : undefined,
        billingCycle: changes.includes('cycle') ? cycle : undefined,
        startDate: changes.includes('start') ? start : undefined,
        renewalDate: changes.includes('end') ? end : undefined,
        price: changes.includes('amount') ? priceNum : undefined,
        notes: changes.includes('note') ? notes.trim() : undefined,
      });
      if (res.status) {
        message.success('Record updated');
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      const msg: string = err?.message || 'Failed to update';
      if (/price|paid/i.test(msg)) setErrors({ price: msg });
      else if (/end date/i.test(msg)) setErrors({ end: msg });
      else message.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const err = (k: keyof Errors) => errors[k] && <p className="m-0 mt-1 text-[12px] text-danger">{errors[k]}</p>;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={600}
      title="Edit billing record"
      subtitle={sub ? `${sub.gymName}${sub.invoiceNo ? ` · ${sub.invoiceNo}` : ''} · ${fmtDate(sub.startDate)} – ${fmtDate(sub.renewalDate)}` : undefined}
      footer={
        <>
          <span className="hidden sm:block mr-auto text-[12px] text-gyment-muted">{changes.length ? `Changing ${changes.join(', ')}` : 'No changes yet'}</span>
          <button type="button" onClick={onClose} className={modalCancelBtn} disabled={saving}>Cancel</button>
          <button type="submit" form="edit-record-form" className={modalPrimaryBtn} disabled={saving || !changes.length}>
            {saving ? 'Saving…' : 'Save correction'}
          </button>
        </>
      }
    >
      <form id="edit-record-form" onSubmit={save} className="space-y-4" noValidate>
        <div className="flex gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-500/20 bg-amber-50/80 dark:bg-amber-500/10 px-3.5 py-2.5 text-[12.5px] text-amber-900 dark:text-amber-200">
          <Info className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Use this to fix a record entered wrongly. To move a gym to another plan, use <b>Upgrade</b> or <b>Renew</b> — they handle credit and invoices properly.</span>
        </div>

        <div>
          <span className={modalLabel}>Plan</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {visiblePlans.map((p) => {
              const active = p.id === planId;
              return (
                <motion.button
                  key={p.id}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setPlanId(p.id)}
                  className={`relative text-left rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${
                    active ? 'border-primary bg-primary-light/70 dark:bg-primary/15' : 'border-primary/15 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] hover:border-primary/40'
                  }`}
                >
                  {active && (
                    <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                  <div className="text-[13px] font-semibold text-gyment-text pr-5 truncate">{p.name}</div>
                  <div className="text-[12px] text-gyment-muted tabular-nums">
                    {fmtMoney(Number(p.monthlyPrice))}/mo · {fmtMoney(Number(p.yearlyPrice))}/yr
                  </div>
                </motion.button>
              );
            })}
          </div>
          {err('plan')}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_1fr] gap-3">
          <div>
            <span className={modalLabel}>Billing</span>
            <Segmented<Cycle>
              id="edit-record-cycle"
              value={cycle}
              onChange={setCycle}
              options={[
                { value: 'MONTHLY', label: 'Monthly' },
                { value: 'YEARLY', label: 'Yearly' },
              ]}
            />
          </div>
          <div>
            <label htmlFor="er-start" className={modalLabel}>Starts</label>
            <input id="er-start" type="date" value={start} onChange={(e) => { setStart(e.target.value); setErrors((x) => ({ ...x, start: undefined, end: undefined })); }} className={`${modalField} ${errors.start ? modalFieldError : ''}`} />
            {err('start')}
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="er-end" className={modalLabel}>Ends</label>
              {start && (
                <button
                  type="button"
                  onClick={() => setEnd(dayjs(start).add(1, cycle === 'YEARLY' ? 'year' : 'month').format('YYYY-MM-DD'))}
                  className="text-[11.5px] font-semibold text-primary-dark cursor-pointer"
                >
                  +1 {cycle === 'YEARLY' ? 'year' : 'month'}
                </button>
              )}
            </div>
            <input id="er-end" type="date" value={end} min={start || undefined} onChange={(e) => { setEnd(e.target.value); setErrors((x) => ({ ...x, end: undefined })); }} className={`${modalField} ${errors.end ? modalFieldError : ''}`} />
            {err('end')}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="er-price" className={modalLabel}>Invoice amount</label>
              {listPrice !== null && priceNum !== listPrice && (
                <button type="button" onClick={() => setPrice(String(listPrice))} className="text-[11.5px] font-semibold text-primary-dark cursor-pointer">
                  List price {fmtMoney(listPrice)}
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted text-[14px]">₹</span>
              <input
                id="er-price"
                inputMode="decimal"
                value={price}
                onChange={(e) => { setPrice(e.target.value.replace(/[^\d.]/g, '')); setErrors((x) => ({ ...x, price: undefined })); }}
                className={`${modalField} pl-7 font-semibold tabular-nums ${errors.price ? modalFieldError : ''}`}
              />
            </div>
            {errors.price ? err('price') : paid > 0 && <p className="m-0 mt-1 text-[12px] text-gyment-muted">{fmtMoney(paid)} already paid on this invoice.</p>}
          </div>
          <div>
            <label htmlFor="er-notes" className={modalLabel}>Note</label>
            <input id="er-notes" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} className={modalField} placeholder="Why this was corrected" />
          </div>
        </div>
      </form>
    </ModalShell>
  );
};
