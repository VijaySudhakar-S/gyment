'use client';

import { usePermissions } from '@/hooks/usePermissions';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { App, Select } from 'antd';
import { Loader2 } from 'lucide-react';
import { ModalShell, Segmented, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { DateField } from '@/components/shared/DateField';
import { PAY_METHODS, durationLabel } from '@/constants/members';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { fmtDate, fmtMoney, todayIST } from '@/lib/formatters';
import type { MemberPayMethod } from '@/types/memberships';
import type { FormErrors } from '@/types/listUi';
import type { RenewModalProps } from '@/types/membershipsUi';

type Field = 'planId' | 'startDate' | 'discount' | 'paidAmount';
type PaidMode = 'full' | 'part' | 'none';
const num = (v: string) => (v === '' ? 0 : Number(v));

function addMonthsDay(day: string, months: number) {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

/** Add the next period. Starts right after the current one by default, so days are never lost. */
export function RenewModal({ open, member, plans, onClose, onDone }: RenewModalProps) {
  const { message } = App.useApp();
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [discount, setDiscount] = useState('');
  const perm = usePermissions();
  const [mode, setMode] = useState<PaidMode>('full');
  const [paid, setPaid] = useState('');
  const [method, setMethod] = useState<MemberPayMethod>('CASH');
  const [ref, setRef] = useState('');
  const [errors, setErrors] = useState<FormErrors<Field>>({});
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && member) {
      const lastPlan = member.current?.plan.id ?? member.periods[0]?.plan.id;
      setPlanId(plans.some((p) => p.id === lastPlan) ? lastPlan! : (plans[0]?.id ?? ''));
      setStartDate(member.nextStartDate);
      setDiscount('');
      setMode('full');
      setPaid('');
      setMethod('CASH');
      setRef('');
      setErrors({});
    }
  }

  const plan = plans.find((p) => p.id === planId) ?? null;
  const bill = useMemo(() => {
    const price = plan?.price ?? 0;
    const d = Math.min(num(discount), price);
    const total = Math.max(0, price - d);
    const p = mode === 'full' ? total : mode === 'none' ? 0 : Math.min(num(paid), total);
    return { price, discount: d, total, paid: p, due: Math.max(0, total - p) };
  }, [plan, discount, mode, paid]);
  const endsOn = plan && startDate ? addMonthsDay(startDate, plan.durationMonths) : null;
  const continues = !!member && startDate === member.nextStartDate && member.nextStartDate !== todayIST();

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!member) return;
    const e: FormErrors<Field> = {};
    if (!plan) e.planId = 'Choose a plan.';
    if (!startDate) e.startDate = 'Pick a start date.';
    if (num(discount) < 0 || num(discount) > bill.price) e.discount = `Up to ${fmtMoney(bill.price)}.`;
    else if (perm.discountMax && num(discount) > perm.discountMax) e.discount = `You can give up to ${fmtMoney(perm.discountMax)}.`;
    if (mode === 'part' && (num(paid) <= 0 || num(paid) >= bill.total)) e.paidAmount = `Between ₹1 and ${fmtMoney(Math.max(0, bill.total - 1))}.`;
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      setBusy(true);
      const r = await membersApi.renew(member.id, { planId, startDate, discount: num(discount), paidAmount: bill.paid, paymentMethod: method, paymentRef: ref.trim() || undefined });
      if (r.status) {
        message.success(r.message || 'Renewed');
        onDone();
        onClose();
      }
    } catch (err) {
      const x = err as { field?: Field | null; message?: string };
      if (x.field) setErrors({ [x.field]: x.message });
      else message.error(x.message || 'Could not renew');
    } finally {
      setBusy(false);
    }
  };

  const needsRef = PAY_METHODS.find((m) => m.value === method)?.needsRef && bill.paid > 0;

  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={`Renew ${member?.name ?? ''}`}
      subtitle="Adds the next membership period and records today’s payment."
      width={620}
      footer={
        <div className="flex items-center gap-3">
          <div className="mr-auto text-[13px]">
            <span className="text-gyment-muted">Total </span>
            <b className="tabular-nums">{fmtMoney(bill.total)}</b>
            <span className="text-gyment-muted"> · </span>
            {bill.due > 0 ? <b className="text-danger tabular-nums">{fmtMoney(bill.due)} due</b> : <b className="text-primary-dark dark:text-primary">Fully paid</b>}
          </div>
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="renew-form" className={modalPrimaryBtn} disabled={busy || !plans.length}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Renew
          </button>
        </div>
      }
    >
      <form id="renew-form" onSubmit={submit} noValidate className="space-y-5">
        {plans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-primary/30 p-5 text-center text-[13px] text-gyment-muted">
            No active plans.{' '}
            <Link href="/memberships" className="font-semibold text-primary-dark dark:text-primary">
              Create one
            </Link>
            .
          </div>
        ) : (
          <div>
            <label htmlFor="rn-plan" className={modalLabel}>Plan</label>
            <Select
              id="rn-plan"
              value={planId || undefined}
              onChange={(v) => setPlanId(v)}
              placeholder="Choose a plan"
              className="w-full gyment-select"
              style={{ height: 40 }}
              status={errors.planId ? 'error' : undefined}
              options={plans.map((p) => ({ value: p.id, label: `${p.name} — ${fmtMoney(p.price)} · ${durationLabel(p.durationMonths)}` }))}
            />
            {errors.planId && <p className="m-0 mt-1.5 text-[12px] text-danger">{errors.planId}</p>}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="rn-start" className={modalLabel}>
              Starts
            </label>
            <DateField
              id="rn-start"
              value={startDate}
              onChange={(v) => {
                setStartDate(v);
                setErrors((x) => ({ ...x, startDate: undefined }));
              }}
              error={!!errors.startDate}
              presets={[
                ...(member && member.nextStartDate !== todayIST() ? [{ label: 'After current plan', value: member.nextStartDate }] : []),
                { label: 'Today', value: todayIST() },
              ]}
            />
            {errors.startDate ? (
              <p className="m-0 mt-1.5 text-[12px] text-danger">{errors.startDate}</p>
            ) : (
              <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">{continues ? 'Right after the current plan — no days lost.' : endsOn ? `Ends ${fmtDate(`${endsOn}T00:00:00+05:30`)}` : ''}</p>
            )}
          </div>
          <div>
            <label htmlFor="rn-disc" className={modalLabel}>
              Discount <span className="text-gyment-muted font-normal">(optional)</span>
            </label>
            <div className="relative">
              <span className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
              <input id="rn-disc" inputMode="decimal" disabled={!perm.can('payments.discount')} value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" className={`${modalField} !pl-8 ${errors.discount ? modalFieldError : ''}`} />
            </div>
            {errors.discount && <p className="m-0 mt-1.5 text-[12px] text-danger">{errors.discount}</p>}
            {!perm.can('payments.discount') && <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">🔒 Restricted by your gym owner</p>}
          </div>
        </div>

        <div>
          <span className={modalLabel}>Payment today</span>
          <Segmented<PaidMode>
            id="rn-mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'full', label: `Full ${fmtMoney(bill.total)}` },
              { value: 'part', label: 'Part' },
              { value: 'none', label: 'Not yet' },
            ]}
          />
        </div>
        {mode === 'part' && (
          <div>
            <label htmlFor="rn-paid" className={modalLabel}>
              Amount received
            </label>
            <div className="relative">
              <span className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
              <input id="rn-paid" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^\d.]/g, ''))} className={`${modalField} !pl-8 ${errors.paidAmount ? modalFieldError : ''}`} />
            </div>
            {errors.paidAmount && <p className="m-0 mt-1.5 text-[12px] text-danger">{errors.paidAmount}</p>}
          </div>
        )}
        {bill.paid > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className={modalLabel}>Method</span>
              <Segmented<MemberPayMethod> id="rn-method" value={method} onChange={setMethod} options={PAY_METHODS.map((m) => ({ value: m.value, label: m.label }))} />
            </div>
            {needsRef && (
              <div>
                <label htmlFor="rn-ref" className={modalLabel}>
                  Reference <span className="text-gyment-muted font-normal">(optional)</span>
                </label>
                <input id="rn-ref" value={ref} onChange={(e) => setRef(e.target.value)} className={modalField} placeholder={method === 'UPI' ? 'UPI transaction ID' : 'UTR number'} />
              </div>
            )}
          </div>
        )}
      </form>
    </ModalShell>
  );
}
