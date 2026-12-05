'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DateField } from '@/components/shared/DateField';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Building2, Check, Copy, KeyRound, Link2, Loader2, Sparkles, TriangleAlert, UserRound, Wallet } from 'lucide-react';
import { gymsApi, type CheckAccountResult, type GymCreateResponse } from '@/lib/api/superadmin/gyms.api';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import type { AddGymModalProps } from '@/types/modals';
import type { PaymentMethod } from '@/types/subscription';
import {
  ModalShell,
  Segmented,
  Toggle,
  modalField,
  modalFieldError,
  modalLabel,
  modalCancelBtn,
  modalPrimaryBtn,
} from '@/components/shared/ModalShell';
import { METHOD_META, MethodPicker, fmtDate, fmtMoney, todayIST } from '@/components/super-admin/billing/BillingKit';
import type { AddGymStep, AddGymMode, AddGymErrors } from '@/types/superAdminUi';
import type { BillingCycle } from '@/types/subscription';



const STEPS = [
  { label: 'Gym', icon: Building2 },
  { label: 'Owner', icon: UserRound },
  { label: 'Plan & billing', icon: Wallet },
];
const TRIAL_PRESETS = [7, 14, 30];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phone10 = (v: string) => {
  let d = v.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
};

const empty = {
  name: '',
  location: '',
  city: '',
  state: '',
  pincode: '',
  adminName: '',
  adminEmail: '',
  adminPhone: '',
  password: '',
};

export const AddGymModal: React.FC<AddGymModalProps> = ({ open, onClose, onSuccess }) => {
  const { message } = App.useApp();
  const router = useRouter();

  const [step, setStep] = useState<AddGymStep>(0);
  const [dir, setDir] = useState(1);
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState<AddGymErrors>({});
  const [setOwnPassword, setSetOwnPassword] = useState(false);

  const [plans, setPlans] = useState<PlanData[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [planId, setPlanId] = useState('');
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');
  const [mode, setMode] = useState<AddGymMode>('PAID');
  const [trialDays, setTrialDays] = useState(14);
  const [price, setPrice] = useState('');

  const [payNow, setPayNow] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(todayIST());

  const [account, setAccount] = useState<CheckAccountResult | null>(null);
  const [checking, setChecking] = useState(false);
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<GymCreateResponse | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // Reset whenever the modal opens
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStep(0);
      setF(empty);
      setErrors({});
      setSetOwnPassword(false);
      setMode('PAID');
      setCycle('MONTHLY');
      setTrialDays(14);
      setPayNow(false);
      setMethod('UPI');
      setReference('');
      setPaidAt(todayIST());
      setAccount(null);
      setCreated(null);
    }
  }

  useEffect(() => {
    if (open) {
      setLoadingPlans(true);
      plansApi
        .getAll()
        .then((r) => {
          const list = Array.isArray(r?.data) ? r.data.filter((p) => p.isActive) : [];
          setPlans(list);
          setPlanId((cur) => (list.some((p) => p.id === cur) ? cur : list[0]?.id ?? ''));
        })
        .catch(() => message.error('Could not load plans'))
        .finally(() => setLoadingPlans(false));
    }
  }, [open, message]);

  const plan = plans.find((p) => p.id === planId);
  const listPrice = plan ? Number(cycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice) : 0;

  // Keep the price in step with plan / cycle changes
  const priceKey = `${planId}|${cycle}`;
  const [lastPriceKey, setLastPriceKey] = useState('');
  if (plan && priceKey !== lastPriceKey) {
    setLastPriceKey(priceKey);
    setPrice(String(listPrice));
    setAmount(String(listPrice));
  }

  const set = (k: keyof typeof empty, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    if (k === 'adminEmail' || k === 'adminPhone') queueCheck(k === 'adminEmail' ? v : f.adminEmail, k === 'adminPhone' ? v : f.adminPhone);
  };

  const queueCheck = (email: string, phone: string) => {
    if (checkTimer.current) clearTimeout(checkTimer.current);
    const e = email.trim().toLowerCase();
    const p = phone10(phone);
    if (!EMAIL_RE.test(e) && !p) {
      setAccount(null);
      return;
    }
    checkTimer.current = setTimeout(async () => {
      setChecking(true);
      try {
        const r = await gymsApi.checkAccount({ email: EMAIL_RE.test(e) ? e : undefined, phone: p ?? undefined });
        setAccount(r?.data ?? null);
      } catch {
        setAccount(null);
      } finally {
        setChecking(false);
      }
    }, 500);
  };

  useEffect(() => () => {
    if (checkTimer.current) clearTimeout(checkTimer.current);
  }, []);

  const linking = !!account?.exists && !account.conflict;
  const priceNum = Number(price);
  const amtNum = Number(amount);

  const validate = (s: AddGymStep): AddGymErrors => {
    const e: AddGymErrors = {};
    if (s === 0) {
      if (f.name.trim().length < 2) e.name = 'Enter the gym name';
      if (f.pincode && !/^\d{6}$/.test(f.pincode)) e.pincode = '6 digits';
    }
    if (s === 1) {
      if (f.adminName.trim().length < 2) e.adminName = 'Enter the owner’s name';
      if (!EMAIL_RE.test(f.adminEmail.trim())) e.adminEmail = 'Enter a valid email';
      if (!phone10(f.adminPhone)) e.adminPhone = 'Enter a 10-digit mobile number';
      if (account?.conflict) e.adminPhone = `Belongs to ${account.conflict.email}`;
      if (account?.exists && account.account?.status !== 'ACTIVE') e.adminEmail = 'This account is not active';
      if (!linking && setOwnPassword && f.password.length < 8) e.password = 'At least 8 characters';
    }
    if (s === 2) {
      if (!planId) e.plan = 'Choose a plan';
      if (mode === 'PAID') {
        if (!price.trim() || !Number.isFinite(priceNum) || priceNum < 0) e.price = 'Enter a valid amount';
        if (payNow && priceNum > 0) {
          if (!Number.isFinite(amtNum) || amtNum <= 0) e.amount = 'Enter the amount received';
          else if (amtNum > priceNum) e.amount = 'More than the invoice';
          if (METHOD_META[method].needsRef && !reference.trim()) e.reference = 'Required for this method';
          if (!paidAt || paidAt > todayIST()) e.paidAt = 'Up to today';
        }
      }
    }
    return e;
  };

  const next = () => {
    const e = validate(step);
    setErrors(e);
    if (Object.keys(e).length) return;
    setDir(1);
    setStep((s) => Math.min(2, s + 1) as AddGymStep);
  };
  const back = () => {
    setDir(-1);
    setStep((s) => Math.max(0, s - 1) as AddGymStep);
  };

  const submit = async () => {
    for (const s of [0, 1, 2] as AddGymStep[]) {
      const e = validate(s);
      if (Object.keys(e).length) {
        setErrors(e);
        setDir(s < step ? -1 : 1);
        setStep(s);
        return;
      }
    }
    try {
      setSubmitting(true);
      const res = await gymsApi.create({
        name: f.name.trim(),
        location: f.location.trim() || undefined,
        city: f.city.trim() || undefined,
        state: f.state.trim() || undefined,
        pincode: f.pincode.trim() || undefined,
        adminName: f.adminName.trim(),
        adminEmail: f.adminEmail.trim(),
        adminPhone: phone10(f.adminPhone)!,
        password: !linking && setOwnPassword ? f.password : undefined,
        planId,
        billingCycle: cycle,
        status: mode === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
        trialDays: mode === 'TRIAL' ? trialDays : undefined,
        price: mode === 'PAID' ? priceNum : undefined,
        payment:
          mode === 'PAID' && payNow && priceNum > 0
            ? { amount: amtNum, method, reference: reference.trim() || undefined, paidAt: new Date(`${paidAt}T12:00:00+05:30`).toISOString() }
            : undefined,
      });
      if (res.status && res.data) {
        setCreated(res.data);
        if (res.data.paymentWarning) message.warning(res.data.paymentWarning);
        onSuccess?.();
      }
    } catch (err: any) {
      const msg: string = err?.message || 'Failed to create gym';
      // Send the person back to the step that has the problem
      if (/mobile|phone|number belongs/i.test(msg)) {
        setErrors({ adminPhone: msg });
        setStep(1);
      } else if (/email|account/i.test(msg)) {
        setErrors({ adminEmail: msg });
        setStep(1);
      } else if (/reference/i.test(msg)) setErrors({ reference: msg });
      else message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const copy = async (v: string, k: string) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopied(k);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      message.info(v);
    }
  };

  const err = (k: string) => errors[k] && <p className="m-0 mt-1 text-[12px] text-danger">{errors[k]}</p>;
  const field = (k: string) => `${modalField} ${errors[k] ? modalFieldError : ''}`;

  const summary = useMemo(() => {
    if (!plan) return '';
    if (mode === 'TRIAL') return `${plan.name} · ${trialDays}-day free trial · no invoice`;
    return `${plan.name} · ${fmtMoney(priceNum || 0)}/${cycle === 'YEARLY' ? 'yr' : 'mo'}${payNow && priceNum > 0 ? ` · ${fmtMoney(amtNum || 0)} received` : ' · invoice pending'}`;
  }, [plan, mode, trialDays, priceNum, cycle, payNow, amtNum]);

  /* ---------------- Success ---------------- */
  if (created) {
    const loginEmail = created.primaryAdmin?.email ?? f.adminEmail;
    return (
      <ModalShell
        open={open}
        onClose={onClose}
        width={540}
        title="Gym created"
        subtitle={`${created.name} · ${created.code}`}
        footer={
          <>
            <button type="button" className={modalCancelBtn} onClick={() => setWasOpen(false)}>Add another</button>
            <button
              type="button"
              className={modalPrimaryBtn}
              onClick={() => {
                onClose();
                router.push(`/super-admin/gyms/${created.id}`);
              }}
            >
              Open gym <ArrowRight className="w-4 h-4" />
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 18 }}
              className="w-12 h-12 shrink-0 rounded-full bg-[linear-gradient(135deg,#35c477,#1f8954)] text-white flex items-center justify-center"
            >
              <Check className="w-6 h-6" strokeWidth={2.5} />
            </motion.div>
            <div className="text-[13.5px] text-gyment-text leading-relaxed">
              {created.activeSubscription?.planName} is live.{' '}
              {created.invoice.trialEndsOn
                ? `Free trial until ${fmtDate(created.invoice.trialEndsOn)}.`
                : created.receipt
                  ? `${fmtMoney(created.receipt.amount)} recorded (${created.receipt.receiptNo}).`
                  : created.invoice.price > 0
                    ? `Invoice ${created.invoice.invoiceNo ?? ''} for ${fmtMoney(created.invoice.price)} is pending.`
                    : 'No charge for this period.'}
            </div>
          </div>

          <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] divide-y divide-primary/10">
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[12px] text-gyment-muted">Owner login</div>
                <div className="text-[14px] font-semibold text-gyment-text truncate">{loginEmail}</div>
              </div>
              <button type="button" onClick={() => copy(loginEmail, 'email')} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-primary-dark hover:bg-primary/10 cursor-pointer" aria-label="Copy email">
                {copied === 'email' ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            {created.generatedPassword ? (
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[12px] text-gyment-muted">Password · shown only once</div>
                  <div className="text-[15px] font-semibold text-gyment-text font-mono tracking-wide">{created.generatedPassword}</div>
                </div>
                <button type="button" onClick={() => copy(created.generatedPassword!, 'pw')} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-primary-dark hover:bg-primary/10 cursor-pointer" aria-label="Copy password">
                  {copied === 'pw' ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            ) : (
              <div className="px-4 py-3 flex items-start gap-2.5 text-[13px] text-gyment-text">
                <Link2 className="w-4 h-4 mt-0.5 text-primary-dark shrink-0" />
                <span>
                  Linked to the existing account — the owner signs in with their current password and picks this gym. They now have {created.totalGymsForAdmin} gyms.
                </span>
              </div>
            )}
          </div>

          {created.generatedPassword && (
            <button
              type="button"
              onClick={() => copy(`GYMENT login\nEmail: ${loginEmail}\nPassword: ${created.generatedPassword}\nhttps://${typeof window !== 'undefined' ? window.location.host : ''}/login`, 'all')}
              className="w-full h-10 rounded-full border border-primary/25 text-[13px] font-semibold text-primary-dark dark:text-primary inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-primary/5"
            >
              {copied === 'all' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Copy login details to share
            </button>
          )}
        </div>
      </ModalShell>
    );
  }

  /* ---------------- Wizard ---------------- */
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={620}
      title="Add gym"
      subtitle={STEPS[step].label === 'Plan & billing' ? summary || 'Choose a plan' : 'A database and owner login are set up automatically.'}
      footer={
        <>
          {step > 0 ? (
            <button type="button" onClick={back} className={`${modalCancelBtn} inline-flex items-center gap-1.5 sm:mr-auto`} disabled={submitting}>
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          ) : (
            <button type="button" onClick={onClose} className={`${modalCancelBtn} sm:mr-auto`}>Cancel</button>
          )}
          {step < 2 ? (
            <button type="button" onClick={next} className={modalPrimaryBtn} disabled={step === 1 && checking}>
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button type="button" onClick={submit} className={modalPrimaryBtn} disabled={submitting || loadingPlans || !planId}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {submitting ? 'Setting up…' : 'Create gym'}
            </button>
          )}
        </>
      }
    >
      {/* Stepper */}
      <div className="flex items-center gap-1.5 mb-5">
        {STEPS.map((s, i) => {
          const done = i < step;
          const active = i === step;
          const Icon = s.icon;
          return (
            <React.Fragment key={s.label}>
              <button
                type="button"
                onClick={() => i < step && (setDir(-1), setStep(i as AddGymStep))}
                className={`flex items-center gap-2 min-w-0 ${i < step ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span
                  className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center transition-colors ${
                    active ? 'bg-primary text-white' : done ? 'bg-primary-light text-primary-dark dark:bg-primary/20 dark:text-primary' : 'bg-white/70 dark:bg-white/[0.05] border border-primary/15 text-gyment-muted'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <Icon className="w-3.5 h-3.5" />}
                </span>
                <span className={`text-[12.5px] font-semibold truncate ${active ? 'text-gyment-text' : 'text-gyment-muted'} ${active ? '' : 'hidden sm:inline'}`}>{s.label}</span>
              </button>
              {i < STEPS.length - 1 && (
                <span className="flex-1 h-[2px] rounded-full bg-primary/10 overflow-hidden min-w-[16px]">
                  <motion.span className="block h-full bg-primary" initial={false} animate={{ width: i < step ? '100%' : '0%' }} transition={{ duration: 0.35 }} />
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div
          key={step}
          custom={dir}
          initial={{ opacity: 0, x: dir * 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -24 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {step === 0 && (
            <div className="space-y-3.5">
              <div>
                <label htmlFor="g-name" className={modalLabel}>Gym name</label>
                <input id="g-name" autoFocus value={f.name} maxLength={120} onChange={(e) => set('name', e.target.value)} className={field('name')} placeholder="e.g. Iron Den Fitness" />
                {err('name')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="g-loc" className={modalLabel}>Area / branch</label>
                  <input id="g-loc" value={f.location} maxLength={120} onChange={(e) => set('location', e.target.value)} className={modalField} placeholder="e.g. Anna Nagar" />
                </div>
                <div>
                  <label htmlFor="g-city" className={modalLabel}>City</label>
                  <input id="g-city" value={f.city} maxLength={80} onChange={(e) => set('city', e.target.value)} className={modalField} placeholder="e.g. Chennai" />
                </div>
                <div>
                  <label htmlFor="g-state" className={modalLabel}>State</label>
                  <input id="g-state" value={f.state} maxLength={80} onChange={(e) => set('state', e.target.value)} className={modalField} placeholder="e.g. Tamil Nadu" />
                </div>
                <div>
                  <label htmlFor="g-pin" className={modalLabel}>PIN code</label>
                  <input id="g-pin" inputMode="numeric" value={f.pincode} maxLength={6} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, ''))} className={field('pincode')} placeholder="600040" />
                  {err('pincode')}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="o-name" className={modalLabel}>Owner’s name</label>
                  <input id="o-name" autoFocus value={f.adminName} maxLength={100} onChange={(e) => set('adminName', e.target.value)} className={field('adminName')} placeholder="Full name" />
                  {err('adminName')}
                </div>
                <div>
                  <label htmlFor="o-email" className={modalLabel}>Email (login)</label>
                  <input id="o-email" type="email" value={f.adminEmail} maxLength={160} onChange={(e) => set('adminEmail', e.target.value)} className={field('adminEmail')} placeholder="owner@example.com" />
                  {err('adminEmail')}
                </div>
                <div>
                  <label htmlFor="o-phone" className={modalLabel}>Mobile</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] text-gyment-muted">+91</span>
                    <input id="o-phone" inputMode="tel" value={f.adminPhone} maxLength={14} onChange={(e) => set('adminPhone', e.target.value.replace(/[^\d+\s-]/g, ''))} className={`${field('adminPhone')} pl-12`} placeholder="98765 43210" />
                  </div>
                  {err('adminPhone')}
                </div>
              </div>

              <AnimatePresence mode="wait">
                {checking ? (
                  <motion.div key="chk" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-[12.5px] text-gyment-muted">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking for an existing account…
                  </motion.div>
                ) : account?.conflict ? (
                  <motion.div key="conf" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2.5 rounded-2xl border border-danger/25 bg-danger/[0.05] p-3 text-[13px] text-gyment-text">
                    <TriangleAlert className="w-4 h-4 mt-0.5 text-danger shrink-0" />
                    <span>
                      This mobile number belongs to <b>{account.conflict.name}</b> ({account.conflict.email}). Use that email to add this gym to their account, or a different number.
                    </span>
                  </motion.div>
                ) : account?.exists && account.account ? (
                  <motion.div key="link" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl border border-primary/25 bg-primary-light/50 dark:bg-primary/10 p-3 text-[13px] text-gyment-text">
                    <div className="flex gap-2.5">
                      <Link2 className="w-4 h-4 mt-0.5 text-primary-dark dark:text-primary shrink-0" />
                      <span>
                        <b>{account.account.name}</b> already has an account
                        {account.account.gymCount ? ` with ${account.account.gymCount} gym${account.account.gymCount === 1 ? '' : 's'}` : ''}. This gym will be added to it — they keep their password and pick the gym after signing in.
                      </span>
                    </div>
                    {account.account.gyms.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 pl-6">
                        {account.account.gyms.slice(0, 4).map((g) => (
                          <span key={g.gymId} className="h-6 px-2.5 rounded-full bg-white/80 dark:bg-white/10 text-[11.5px] font-medium text-gyment-text inline-flex items-center">{g.gymName}</span>
                        ))}
                        {account.account.gyms.length > 4 && <span className="text-[11.5px] text-gyment-muted self-center">+{account.account.gyms.length - 4} more</span>}
                      </div>
                    )}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {!linking && (
                <div className="rounded-2xl border border-primary/15 bg-white/55 dark:bg-white/[0.03]">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <div className="flex items-start gap-2.5">
                      <KeyRound className="w-4 h-4 mt-0.5 text-gyment-muted shrink-0" />
                      <div>
                        <div className="text-[13.5px] font-semibold text-gyment-text">Set a password myself</div>
                        <div className="text-[12px] text-gyment-muted">{setOwnPassword ? 'Share it with the owner securely.' : 'Otherwise a strong one is generated and shown once.'}</div>
                      </div>
                    </div>
                    <Toggle checked={setOwnPassword} onChange={setSetOwnPassword} label="Set password" />
                  </div>
                  <AnimatePresence initial={false}>
                    {setOwnPassword && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <div className="px-3.5 pb-3.5">
                          <input type="text" autoComplete="new-password" value={f.password} onChange={(e) => set('password', e.target.value)} className={field('password')} placeholder="At least 8 characters" />
                          {err('password')}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3.5">
              <Segmented<AddGymMode>
                id="add-gym-mode"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setErrors({});
                }}
                options={[
                  { value: 'PAID', label: 'Paid plan' },
                  { value: 'TRIAL', label: 'Free trial' },
                ]}
              />

              <div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {loadingPlans && plans.length === 0
                    ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-[64px] rounded-xl bg-primary/5 animate-pulse" />)
                    : plans.map((p) => {
                        const active = p.id === planId;
                        const pr = Number(cycle === 'YEARLY' ? p.yearlyPrice : p.monthlyPrice);
                        return (
                          <motion.button
                            key={p.id}
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => {
                              setPlanId(p.id);
                              setErrors({});
                            }}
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
                            <div className="text-[14.5px] font-semibold text-gyment-text tabular-nums">
                              {mode === 'TRIAL' ? <span className="text-primary-dark dark:text-primary">Free</span> : fmtMoney(pr)}
                              {mode === 'PAID' && <span className="text-[11.5px] font-normal text-gyment-muted">/{cycle === 'YEARLY' ? 'yr' : 'mo'}</span>}
                            </div>
                          </motion.button>
                        );
                      })}
                </div>
                {!loadingPlans && plans.length === 0 && <p className="m-0 mt-1 text-[12px] text-danger">No active plans — enable one on the Plans page first.</p>}
                {err('plan')}
              </div>

              {mode === 'TRIAL' ? (
                <div>
                  <span className={modalLabel}>Trial length</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {TRIAL_PRESETS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setTrialDays(d)}
                        className={`h-9 px-4 rounded-full text-[13px] font-semibold cursor-pointer transition-colors ${trialDays === d ? 'bg-primary text-white' : 'bg-white/70 dark:bg-white/[0.05] border border-primary/15 text-gyment-text hover:border-primary/40'}`}
                      >
                        {d} days
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={trialDays}
                      onChange={(e) => setTrialDays(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                      className={`${modalField} !w-[90px]`}
                      aria-label="Custom trial days"
                    />
                  </div>
                  <p className="m-0 mt-2 text-[12.5px] text-gyment-muted">
                    Full {plan?.name ?? 'plan'} features until {fmtDate(new Date(Date.now() + trialDays * 86_400_000))}. When it ends, the gym gets the grace period, then pauses until you renew.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-3">
                    <div>
                      <span className={modalLabel}>Billing</span>
                      <Segmented<BillingCycle>
                        id="add-gym-cycle"
                        value={cycle}
                        onChange={setCycle}
                        options={[
                          { value: 'MONTHLY', label: 'Monthly' },
                          { value: 'YEARLY', label: 'Yearly' },
                        ]}
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="g-price" className={modalLabel}>First invoice</label>
                        {plan && priceNum !== listPrice && (
                          <button type="button" onClick={() => { setPrice(String(listPrice)); setAmount(String(listPrice)); }} className="text-[11.5px] font-semibold text-primary-dark cursor-pointer">
                            Reset to {fmtMoney(listPrice)}
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted text-[14px]">₹</span>
                        <input
                          id="g-price"
                          inputMode="decimal"
                          value={price}
                          onChange={(e) => {
                            const v = e.target.value.replace(/[^\d.]/g, '');
                            setPrice(v);
                            setAmount(v);
                          }}
                          className={`${field('price')} pl-7 font-semibold tabular-nums`}
                        />
                      </div>
                      {err('price')}
                    </div>
                  </div>

                  {priceNum > 0 && (
                    <div className="rounded-2xl border border-primary/15 bg-white/55 dark:bg-white/[0.03] overflow-hidden">
                      <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                        <div>
                          <div className="text-[13.5px] font-semibold text-gyment-text">Payment received now</div>
                          <div className="text-[12px] text-gyment-muted">{payNow ? 'A receipt is created with the gym.' : 'Invoice stays pending — record the payment when it arrives.'}</div>
                        </div>
                        <Toggle checked={payNow} onChange={setPayNow} label="Payment received now" />
                      </div>
                      <AnimatePresence initial={false}>
                        {payNow && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                            <div className="px-3.5 pb-3.5 pt-2 space-y-3 border-t border-primary/10">
                              <MethodPicker value={method} onChange={(m) => { setMethod(m); setErrors((e) => ({ ...e, reference: undefined })); }} />
                              <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr_150px] gap-3">
                                <div>
                                  <label htmlFor="p-amt" className={modalLabel}>Amount</label>
                                  <div className="relative">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted text-[14px]">₹</span>
                                    <input id="p-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} className={`${field('amount')} pl-7 tabular-nums`} />
                                  </div>
                                  {err('amount')}
                                </div>
                                <div>
                                  <label htmlFor="p-ref" className={modalLabel}>{METHOD_META[method].refLabel}</label>
                                  <input id="p-ref" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} className={field('reference')} placeholder={METHOD_META[method].refPlaceholder} />
                                  {err('reference')}
                                </div>
                                <div>
                                  <label htmlFor="p-date" className={modalLabel}>Received on</label>
                                  <DateField id="p-date" value={paidAt} max={todayIST()} min={dayjs(todayIST()).subtract(365, 'day').format('YYYY-MM-DD')} presets={[{ label: 'Today', value: todayIST() }, { label: 'Yesterday', value: dayjs(todayIST()).subtract(1, 'day').format('YYYY-MM-DD') }]} onChange={setPaidAt} error={!!errors.paidAt} />
                                  {err('paidAt')}
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </ModalShell>
  );
};
