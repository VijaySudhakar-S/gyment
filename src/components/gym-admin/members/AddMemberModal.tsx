'use client';

import { usePermissions } from '@/hooks/usePermissions';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { App, Select } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Loader2 } from 'lucide-react';
import { ModalShell, Segmented, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { DateField } from '@/components/shared/DateField';
import { GENDER_OPTIONS, PAY_METHODS, durationLabel } from '@/constants/members';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { fmtDate, fmtMoney, todayIST } from '@/lib/formatters';
import type { GenderKey, MemberPayMethod } from '@/types/memberships';
import type { FormErrors } from '@/types/listUi';
import type { AddMemberModalProps } from '@/types/membershipsUi';

type Field = 'name' | 'phone' | 'email' | 'dateOfBirth' | 'planId' | 'startDate' | 'joinDate' | 'discount' | 'paidAmount' | 'paymentRef' | 'emergencyPhone' | 'trainerId';
type PaidMode = 'full' | 'part' | 'none';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneOk = (v: string) => /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''));
const num = (v: string) => (v === '' ? 0 : Number(v));

function addMonthsDay(day: string, months: number) {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

const blank = () => ({
  name: '',
  phone: '',
  gender: 'MALE' as GenderKey,
  email: '',
  dateOfBirth: '',
  address: '',
  emergencyName: '',
  emergencyPhone: '',
  notes: '',
  joinDate: todayIST(),
  planId: '',
  startDate: todayIST(),
  trainerId: '',
  discount: '',
  paidMode: 'full' as PaidMode,
  paidAmount: '',
  method: 'CASH' as MemberPayMethod,
  paymentRef: '',
});

/** Add a member with their first plan and payment — one screen, live bill on the right/bottom. */
export function AddMemberModal({ open, plans, trainers, canAssignTrainer, onClose, onSaved, initial }: AddMemberModalProps) {
  const { message } = App.useApp();
  const perm = usePermissions();
  const canDiscount = perm.can('payments.discount');
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState<FormErrors<Field>>({});
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [wasOpen, setWasOpen] = useState(false);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setF({ ...blank(), planId: plans[0]?.id ?? '', ...(initial?.name ? { name: initial.name } : {}), ...(initial?.phone ? { phone: initial.phone } : {}), ...(initial?.notes ? { notes: initial.notes } : {}) });
      setErrors({});
      setMore(false);
      setStep(1);
    }
  }

  const set = <K extends keyof ReturnType<typeof blank>>(k: K, v: ReturnType<typeof blank>[K]) => {
    setF((s) => ({ ...s, [k]: v }));
    if (errors[k as Field]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const plan = plans.find((p) => p.id === f.planId) ?? null;
  const bill = useMemo(() => {
    const price = plan?.price ?? 0;
    const fee = plan?.admissionFee ?? 0;
    const discount = Math.min(num(f.discount), price + fee);
    const total = Math.max(0, price + fee - discount);
    const paid = f.paidMode === 'full' ? total : f.paidMode === 'none' ? 0 : Math.min(num(f.paidAmount), total);
    return { price, fee, discount, total, paid, due: Math.max(0, total - paid) };
  }, [plan, f.discount, f.paidMode, f.paidAmount]);
  const endsOn = plan && f.startDate ? addMonthsDay(f.startDate, plan.durationMonths) : null;
  const needsRef = PAY_METHODS.find((m) => m.value === f.method)?.needsRef && bill.paid > 0;

  const STEP1: Field[] = ['name', 'phone', 'email', 'dateOfBirth', 'emergencyPhone'];
  const validate1 = () => {
    const e: FormErrors<Field> = {};
    if (f.name.trim().length < 2) e.name = 'Enter the member’s name.';
    if (!phoneOk(f.phone)) e.phone = 'Enter a valid 10-digit mobile number.';
    if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email or leave it empty.';
    if (f.emergencyPhone.trim() && !phoneOk(f.emergencyPhone)) e.emergencyPhone = 'Enter a valid number.';
    setErrors(e);
    if (e.emergencyPhone) setMore(true);
    return !Object.keys(e).length;
  };

  const validate = () => {
    const e: FormErrors<Field> = {};
    if (f.name.trim().length < 2) e.name = 'Enter the member’s name.';
    if (!phoneOk(f.phone)) e.phone = 'Enter a valid 10-digit mobile number.';
    if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email or leave it empty.';
    if (f.emergencyPhone.trim() && !phoneOk(f.emergencyPhone)) e.emergencyPhone = 'Enter a valid number.';
    if (!plan) e.planId = 'Choose a plan.';
    if (f.startDate && f.joinDate && f.startDate < f.joinDate) e.startDate = 'Can’t start before the join date.';
    if (num(f.discount) < 0 || num(f.discount) > bill.price + bill.fee) e.discount = `Up to ${fmtMoney(bill.price + bill.fee)}.`;
    else if (perm.discountMax && num(f.discount) > perm.discountMax) e.discount = `You can give up to ${fmtMoney(perm.discountMax)}.`;
    if (f.paidMode === 'part' && (num(f.paidAmount) <= 0 || num(f.paidAmount) >= bill.total)) e.paidAmount = `Enter an amount between ₹1 and ${fmtMoney(Math.max(0, bill.total - 1))}.`;
    setErrors(e);
    if (e.emergencyPhone) setMore(true);
    if (STEP1.some((k) => e[k])) setStep(1);
    return !Object.keys(e).length;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (step === 1) {
      if (validate1()) setStep(2);
      return;
    }
    if (!validate()) return;
    try {
      setBusy(true);
      const r = await membersApi.createMember({
        name: f.name.trim(),
        phone: f.phone.trim(),
        gender: f.gender,
        email: f.email.trim() || undefined,
        dateOfBirth: f.dateOfBirth || undefined,
        address: f.address.trim() || undefined,
        emergencyName: f.emergencyName.trim() || undefined,
        emergencyPhone: f.emergencyPhone.trim() || undefined,
        notes: f.notes.trim() || undefined,
        joinDate: f.joinDate,
        planId: f.planId,
        startDate: f.startDate,
        trainerId: f.trainerId || null,
        discount: num(f.discount),
        paidAmount: bill.paid,
        paymentMethod: f.method,
        paymentRef: f.paymentRef.trim() || undefined,
      });
      if (r.status && r.data) {
        message.success(r.message || 'Member added');
        onSaved({ id: r.data.id, name: r.data.name });
        onClose();
      }
    } catch (err) {
      const x = err as { field?: Field | null; message?: string };
      if (x.field) {
        setErrors({ [x.field]: x.message });
        if (STEP1.includes(x.field)) setStep(1);
        if (x.field === 'emergencyPhone') setMore(true);
      } else message.error(x.message || 'Could not add the member');
    } finally {
      setBusy(false);
    }
  };

  const err = (k: Field) => errors[k] && <p className="m-0 mt-1.5 text-[12px] text-danger">{errors[k]}</p>;
  const cls = (k: Field) => `${modalField} ${errors[k] ? modalFieldError : ''}`;
  const section = 'text-[11.5px] font-semibold uppercase tracking-[0.1em] text-gyment-muted mb-3';

  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onClose}
      title="Add member"
      subtitle={step === 1 ? 'Step 1 of 2 — who they are' : 'Step 2 of 2 — plan and payment today'}
      width={step === 1 ? 600 : 680}
      footer={
        <div className="flex items-center gap-3">
          <div className={`mr-auto min-w-0 text-[13px] ${step === 1 ? 'invisible' : ''}`}>
            {plan ? (
              <>
                <span className="text-gyment-muted">Total </span>
                <b className="text-gyment-text tabular-nums">{fmtMoney(bill.total)}</b>
                <span className="text-gyment-muted"> · </span>
                {bill.due > 0 ? <b className="text-danger tabular-nums">{fmtMoney(bill.due)} due</b> : <b className="text-primary-dark dark:text-primary">Fully paid</b>}
              </>
            ) : (
              <span className="text-gyment-muted">Pick a plan</span>
            )}
          </div>
          <button type="button" className={modalCancelBtn} onClick={step === 1 ? onClose : () => setStep(1)} disabled={busy}>
            {step === 1 ? 'Cancel' : 'Back'}
          </button>
          <button type="submit" form="add-member-form" className={modalPrimaryBtn} disabled={busy || (step === 2 && !plans.length)}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} {step === 1 ? 'Next: plan' : 'Add member'}
          </button>
        </div>
      }
    >
      <form id="add-member-form" onSubmit={submit} noValidate className="space-y-6">
        <div className="flex gap-1.5" aria-hidden>
          <span className="h-1 flex-1 rounded-full bg-primary" />
          <span className={`h-1 flex-1 rounded-full transition-colors ${step === 2 ? 'bg-primary' : 'bg-primary/15'}`} />
        </div>
        {/* 1 — Person */}
        {step === 1 && (
        <section>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="am-name" className={modalLabel}>
                Full name
              </label>
              <input id="am-name" autoFocus value={f.name} onChange={(e) => set('name', e.target.value)} className={cls('name')} placeholder="Ravi Kumar" />
              {err('name')}
            </div>
            <div>
              <label htmlFor="am-phone" className={modalLabel}>
                Mobile <span className="text-gyment-muted font-normal">(app login)</span>
              </label>
              <input id="am-phone" type="tel" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} className={cls('phone')} placeholder="98765 43210" />
              {err('phone')}
            </div>
            <div>
              <span className={modalLabel}>Gender</span>
              <Segmented<GenderKey> id="am-gender" value={f.gender} onChange={(v) => set('gender', v)} options={GENDER_OPTIONS} />
            </div>
            <div>
              <label htmlFor="am-dob" className={modalLabel}>
                Date of birth <span className="text-gyment-muted font-normal">(optional)</span>
              </label>
              <DateField id="am-dob" value={f.dateOfBirth} onChange={(v) => set('dateOfBirth', v)} max={todayIST()} error={!!errors.dateOfBirth} placeholder="Pick a date" />
              {err('dateOfBirth')}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="am-email" className={modalLabel}>
                Email <span className="text-gyment-muted font-normal">(optional)</span>
              </label>
              <input id="am-email" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} className={cls('email')} placeholder="ravi@example.com" />
              {err('email')}
            </div>
          </div>

          <button type="button" onClick={() => setMore((v) => !v)} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-primary-dark dark:text-primary cursor-pointer">
            <ChevronDown className={`w-4 h-4 transition-transform ${more ? 'rotate-180' : ''}`} /> {more ? 'Fewer details' : 'Address, emergency contact & notes'}
          </button>
          <AnimatePresence initial={false}>
            {more && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="am-address" className={modalLabel}>
                      Address
                    </label>
                    <input id="am-address" value={f.address} onChange={(e) => set('address', e.target.value)} className={modalField} placeholder="Street, area, city" />
                  </div>
                  <div>
                    <label htmlFor="am-ename" className={modalLabel}>
                      Emergency contact
                    </label>
                    <input id="am-ename" value={f.emergencyName} onChange={(e) => set('emergencyName', e.target.value)} className={modalField} placeholder="Name" />
                  </div>
                  <div>
                    <label htmlFor="am-ephone" className={modalLabel}>
                      Emergency mobile
                    </label>
                    <input id="am-ephone" type="tel" value={f.emergencyPhone} onChange={(e) => set('emergencyPhone', e.target.value)} className={cls('emergencyPhone')} placeholder="98765 43210" />
                    {err('emergencyPhone')}
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="am-notes" className={modalLabel}>
                      Notes
                    </label>
                    <textarea id="am-notes" rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} className={`${modalField} !h-auto py-2.5 resize-none`} placeholder="Injuries, goals, preferred timing…" />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        )}
        {step === 2 && (
        <div className="space-y-6 min-w-0">
        {/* 2 — Plan */}
        <section>
          {plans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-primary/30 p-5 text-center text-[13px] text-gyment-muted">
              You don’t have an active plan yet.{' '}
              <Link href="/memberships" className="font-semibold text-primary-dark dark:text-primary">
                Create a plan
              </Link>{' '}
              first.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="am-plan" className={modalLabel}>Plan</label>
                  <Select
                    id="am-plan"
                    value={f.planId || undefined}
                    onChange={(v) => set('planId', v)}
                    placeholder="Choose a plan"
                    className="w-full gyment-select"
                    style={{ height: 40 }}
                    status={errors.planId ? 'error' : undefined}
                    options={plans.map((p) => ({ value: p.id, label: `${p.name} — ${fmtMoney(p.price)} · ${durationLabel(p.durationMonths)}${p.admissionFee > 0 ? ` + ${fmtMoney(p.admissionFee)} joining` : ''}` }))}
                  />
                </div>
                {canAssignTrainer && (
                  <div>
                    <label htmlFor="am-trainer" className={modalLabel}>
                      Trainer <span className="text-gyment-muted font-normal">(optional)</span>
                    </label>
                    <Select
                      id="am-trainer"
                      value={f.trainerId || undefined}
                      onChange={(v) => set('trainerId', v ?? '')}
                      allowClear
                      placeholder="Not assigned"
                      className="w-full gyment-select"
                      style={{ height: 40 }}
                      options={trainers.map((t) => ({ value: t.id, label: t.status === 'ON_LEAVE' ? `${t.name} (on leave)` : t.name }))}
                    />
                    {err('trainerId')}
                  </div>
                )}
              </div>
              {err('planId')}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="am-join" className={modalLabel}>
                    Joined on
                  </label>
                  <DateField id="am-join" value={f.joinDate} onChange={(v) => setF((s) => ({ ...s, joinDate: v, startDate: s.startDate < v ? v : s.startDate }))} max={todayIST()} error={!!errors.joinDate} presets={[{ label: 'Today', value: todayIST() }]} />
                  {err('joinDate')}
                </div>
                <div>
                  <label htmlFor="am-start" className={modalLabel}>
                    Plan starts
                  </label>
                  <DateField id="am-start" value={f.startDate} onChange={(v) => set('startDate', v)} min={f.joinDate} error={!!errors.startDate} presets={[{ label: 'Today', value: todayIST() }]} />
                  {errors.startDate ? err('startDate') : endsOn && <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">Ends {fmtDate(`${endsOn}T00:00:00+05:30`)}</p>}
                </div>
              </div>

            </>
          )}
        </section>

        {/* 3 — Payment */}
        {plan && (
          <section>
            <div className={section}>Payment today</div>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_210px] gap-4">
              <div className="space-y-4">
                <div>
                  <span className={modalLabel}>How much did they pay?</span>
                  <Segmented<PaidMode>
                    id="am-paid"
                    value={f.paidMode}
                    onChange={(v) => set('paidMode', v)}
                    options={[
                      { value: 'full', label: 'Full amount' },
                      { value: 'part', label: 'Part' },
                      { value: 'none', label: 'Not yet' },
                    ]}
                  />
                </div>
                {f.paidMode === 'part' && (
                  <div>
                    <label htmlFor="am-paidamt" className={modalLabel}>
                      Amount received
                    </label>
                    <div className="relative">
                      <span className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
                      <input id="am-paidamt" inputMode="decimal" value={f.paidAmount} onChange={(e) => set('paidAmount', e.target.value.replace(/[^\d.]/g, ''))} className={`${cls('paidAmount')} pl-8!`} />
                    </div>
                    {err('paidAmount')}
                  </div>
                )}
                {bill.paid > 0 && (
                  <div className="space-y-4">
                    <div>
                      <span className={modalLabel}>Method</span>
                      <Segmented<MemberPayMethod> id="am-method" value={f.method} onChange={(v) => set('method', v)} options={PAY_METHODS.map((m) => ({ value: m.value, label: m.label }))} />
                    </div>
                    {needsRef && (
                      <div>
                        <label htmlFor="am-ref" className={modalLabel}>
                          Reference <span className="text-gyment-muted font-normal">(optional)</span>
                        </label>
                        <input id="am-ref" value={f.paymentRef} onChange={(e) => set('paymentRef', e.target.value)} className={modalField} placeholder={f.method === 'UPI' ? 'UPI transaction ID' : 'UTR number'} />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* bill */}
              <div className="rounded-2xl bg-primary/[0.05] dark:bg-white/[0.03] p-4 text-[13px] space-y-2 self-start">
                <div className="flex justify-between">
                  <span className="text-gyment-muted">{plan.name}</span>
                  <span className="tabular-nums">{fmtMoney(bill.price)}</span>
                </div>
                {bill.fee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gyment-muted">Joining fee</span>
                    <span className="tabular-nums">{fmtMoney(bill.fee)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center gap-2">
                  <label htmlFor="am-discount" className="text-gyment-muted">
                    Discount
                  </label>
                  <div className="relative w-[96px]">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gyment-muted text-[12px]">−₹</span>
                    <input id="am-discount" inputMode="decimal" disabled={!canDiscount} title={canDiscount ? undefined : 'Restricted by your gym owner'} value={f.discount} onChange={(e) => set('discount', e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" className={`w-full h-8 pl-7 pr-2 rounded-lg border text-right text-[13px] bg-white/80 dark:bg-white/[0.04] outline-none focus:border-primary ${errors.discount ? 'border-danger' : 'border-primary/15'}`} />
                  </div>
                </div>
                {errors.discount && <p className="m-0 text-[11.5px] text-danger text-right">{errors.discount}</p>}
                {!canDiscount && <p className="m-0 text-[11.5px] text-gyment-muted text-right">🔒 Discount restricted by your gym owner</p>}
                <div className="pt-2 border-t border-primary/10 flex justify-between font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">{fmtMoney(bill.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gyment-muted">Paid now</span>
                  <span className="tabular-nums">{fmtMoney(bill.paid)}</span>
                </div>
                <div className={`flex justify-between font-semibold ${bill.due > 0 ? 'text-danger' : 'text-primary-dark dark:text-primary'}`}>
                  <span>{bill.due > 0 ? 'Due' : 'Balance'}</span>
                  <span className="tabular-nums">{fmtMoney(bill.due)}</span>
                </div>
              </div>
            </div>
          </section>
        )}
        </div>
        )}
      </form>
    </ModalShell>
  );
}
