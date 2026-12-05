'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { DateField } from '@/components/shared/DateField';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Check, Info, Loader2, RefreshCw } from 'lucide-react';
import dayjs from 'dayjs';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { subscriptionsApi, type UpgradePreview } from '@/lib/api/superadmin/subscriptions.api';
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
import type { RenewGymSubscriptionModalProps } from '@/types/modals';
import type { RenewMode, RenewFormErrors } from '@/types/superAdminUi';
import type { BillingCycle } from '@/types/subscription';



const addCycle = (d: string, c: BillingCycle) => dayjs(d).add(1, c === 'YEARLY' ? 'year' : 'month').format('YYYY-MM-DD');

/**
 * Renew = start the next billing period (an invoice).
 * Payment can be recorded right away, or later from the invoice.
 */
export const RenewGymSubscriptionModal: React.FC<RenewGymSubscriptionModalProps> = ({ open, onClose, gymId, gymName, currentSub, onSuccess, initialMode = 'RENEW' }) => {
  const { message } = App.useApp();
  const [plans, setPlans] = useState<PlanData[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<RenewFormErrors>({});

  const [planId, setPlanId] = useState('');
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');
  const [start, setStart] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');

  // Only a period that is running today can be upgraded (not a queued renewal)
  const canUpgrade = currentSub?.status === 'ACTIVE' && (!currentSub.startDate || new Date(currentSub.startDate).getTime() <= Date.now());
  const [mode, setMode] = useState<RenewMode>('RENEW');
  const [quote, setQuote] = useState<UpgradePreview | null>(null);
  const [quoting, setQuoting] = useState(false);

  const [payNow, setPayNow] = useState(true);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(todayIST());

  useEffect(() => {
    if (open) {
      setLoadingPlans(true);
      plansApi
        .getAll()
        .then((res) => res.status && Array.isArray(res.data) && setPlans(res.data))
        .catch(() => message.error('Could not load plans'))
        .finally(() => setLoadingPlans(false));
    }
  }, [open, message]);

  const [queuedNote, setQueuedNote] = useState<string | null>(null);
  const [queuedStart, setQueuedStart] = useState<string | null>(null);

  // Initialise once plans are in
  useEffect(() => {
    if (open && gymId) {
      const today = todayIST();
      const end = currentSub?.renewalDate ? dayjs(currentSub.renewalDate).format('YYYY-MM-DD') : null;
      // Same rule as the server: continue from the current end date if it's ahead, or if the gym is in its grace period
      const live = ['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(currentSub?.status ?? '');
      const continues = live && end && (end > today || currentSub?.status === 'PAST_DUE');
      const s = queuedStart ?? (continues ? end! : today);
      const c: BillingCycle = currentSub?.billingCycle || 'MONTHLY';
      const active = plans.filter((p) => p.isActive || p.id === currentSub?.planId);
      const pid = active.find((p) => p.id === currentSub?.planId)?.id || active[0]?.id || '';
      const pl = plans.find((p) => p.id === pid);
      const pr = pl ? (c === 'YEARLY' ? Number(pl.yearlyPrice) : Number(pl.monthlyPrice)) : Number(currentSub?.price || 0);
      setPlanId(pid);
      setCycle(c);
      setStart(s);
      setPrice(String(pr));
      setAmount(String(pr));
      setNotes('');
      setPayNow(true);
      setMethod('UPI');
      setReference('');
      setPaidAt(today);
      setErrors({});
      setMode(initialMode === 'UPGRADE' && currentSub?.status === 'ACTIVE' && (!currentSub.startDate || new Date(currentSub.startDate).getTime() <= Date.now()) ? 'UPGRADE' : 'RENEW');
      setQuote(null);
    }
  }, [open, gymId, currentSub, plans, initialMode, queuedStart]);

  // If a renewal is already queued, the next period starts after the LAST one, not the current one
  useEffect(() => {
    let alive = true;
    if (open && gymId) {
      setQueuedNote(null);
      setQueuedStart(null);
      subscriptionsApi
        .getGymBilling(gymId)
        .then((r) => {
          if (!alive || !r.data) return;
          const now = Date.now();
          const queued = r.data.invoices
            .filter((i) => (i.status === 'ACTIVE' || i.status === 'TRIAL') && new Date(i.startDate).getTime() > now)
            .sort((a, b) => b.renewalDate.localeCompare(a.renewalDate))[0];
          if (queued) {
            setQueuedStart(dayjs(queued.renewalDate).format('YYYY-MM-DD'));
            setQueuedNote(`A ${queued.planName} renewal is already queued (${fmtDate(queued.startDate)} – ${fmtDate(queued.renewalDate)}), so this one starts after it.`);
          }
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [open, gymId]);

  // Live upgrade quote whenever plan / cycle changes in upgrade mode
  useEffect(() => {
    let alive = true;
    if (open && gymId && mode === 'UPGRADE' && planId) {
      setQuoting(true);
      subscriptionsApi
        .quoteUpgrade(gymId, planId, cycle)
        .then((r) => {
          if (!alive || !r.data) return;
          setQuote(r.data);
          setAmount(String(r.data.netPayable));
        })
        .catch((e) => alive && message.error(e?.message || 'Could not price the upgrade'))
        .finally(() => alive && setQuoting(false));
    }
    return () => {
      alive = false;
    };
  }, [open, gymId, mode, planId, cycle, message]);

  const monthlyEq = (p: number, c: BillingCycle) => (c === 'YEARLY' ? p / 12 : p);
  const currentMonthly = currentSub ? monthlyEq(Number(currentSub.price), currentSub.billingCycle) : 0;
  const isUpgradeOption = (p: PlanData) => monthlyEq(Number(cycle === 'YEARLY' ? p.yearlyPrice : p.monthlyPrice), cycle) > currentMonthly;

  const visiblePlans = useMemo(() => plans.filter((p) => p.isActive || p.id === currentSub?.planId), [plans, currentSub]);
  const plan = plans.find((p) => p.id === planId);
  const listPrice = plan ? (cycle === 'YEARLY' ? Number(plan.yearlyPrice) : Number(plan.monthlyPrice)) : 0;
  const end = start ? addCycle(start, cycle) : '';
  const priceNum = Number(price);
  const amtNum = Number(amount);
  const isFree = Number.isFinite(priceNum) && priceNum === 0;
  /** What the payment section pays towards: the renewal price, or the upgrade's net due */
  const payTotal = mode === 'UPGRADE' ? quote?.netPayable ?? 0 : priceNum;

  const pickPlan = (id: string, c: BillingCycle = cycle) => {
    const p = plans.find((x) => x.id === id);
    setPlanId(id);
    if (p) {
      const v = String(c === 'YEARLY' ? Number(p.yearlyPrice) : Number(p.monthlyPrice));
      setPrice(v);
      setAmount(v);
    }
    setErrors({});
  };

  const validate = (): RenewFormErrors => {
    const e: RenewFormErrors = {};
    if (!planId) e.plan = 'Choose a plan';
    if (mode === 'UPGRADE') {
      if (!quote?.allowed) e.plan = quote?.reason || 'Choose a higher plan';
      const due = quote?.netPayable ?? 0;
      if (payNow && due > 0) {
        if (!amount.trim() || !Number.isFinite(amtNum) || amtNum <= 0) e.amount = 'Enter the amount received';
        else if (amtNum > due) e.amount = 'Can’t be more than what’s due';
        if (METHOD_META[method].needsRef && !reference.trim()) e.reference = `${METHOD_META[method].refLabel} is required`;
        if (!paidAt || paidAt > todayIST()) e.paidAt = 'Pick a date up to today';
      }
      return e;
    }
    if (!start) e.start = 'Pick a start date';
    if (!price.trim() || !Number.isFinite(priceNum) || priceNum < 0) e.price = 'Enter a valid price';
    if (payNow && !isFree) {
      if (!amount.trim() || !Number.isFinite(amtNum) || amtNum <= 0) e.amount = 'Enter the amount received';
      else if (amtNum > priceNum) e.amount = 'Can’t be more than the price';
      if (METHOD_META[method].needsRef && !reference.trim()) e.reference = `${METHOD_META[method].refLabel} is required`;
      if (!paidAt || paidAt > todayIST()) e.paidAt = 'Pick a date up to today';
    }
    return e;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!gymId) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    if (mode === 'UPGRADE') {
      try {
        setSubmitting(true);
        const due = quote?.netPayable ?? 0;
        const res = await subscriptionsApi.upgrade({
          gymId,
          planId,
          billingCycle: cycle,
          payment:
            payNow && due > 0
              ? { amount: amtNum, method, reference: reference.trim() || undefined, paidAt: new Date(`${paidAt}T12:00:00+05:30`).toISOString() }
              : undefined,
        });
        if (res.status) {
          if (res.data?.paymentWarning) message.warning(res.data.paymentWarning);
          else message.success(res.message || 'Upgraded');
          onSuccess();
          onClose();
        }
      } catch (err: any) {
        const msg = err?.message || 'Upgrade failed';
        if (/reference/i.test(msg)) setErrors({ reference: msg });
        else message.error(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }
    try {
      setSubmitting(true);
      const res = await subscriptionsApi.renew({
        gymId,
        planId,
        billingCycle: cycle,
        startDate: start,
        renewalDate: end,
        price: priceNum,
        notes: notes.trim() || undefined,
        payment:
          payNow && !isFree
            ? { amount: amtNum, method, reference: reference.trim() || undefined, paidAt: new Date(`${paidAt}T12:00:00+05:30`).toISOString() }
            : undefined,
      });
      if (res.status) {
        message.success(res.message || 'Renewed');
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to renew';
      if (/reference/i.test(msg)) setErrors({ reference: msg });
      else message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const err = (k: keyof RenewFormErrors) => errors[k] && <p className="m-0 mt-1 text-[12px] text-danger">{errors[k]}</p>;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={600}
      title={mode === 'UPGRADE' ? 'Upgrade plan' : 'Renew subscription'}
      subtitle={gymName ? `${gymName}${currentSub ? ` · now on ${currentSub.planName}, ends ${fmtDate(currentSub.renewalDate)}` : ''}` : undefined}
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn} disabled={submitting}>Cancel</button>
          {mode === 'UPGRADE' ? (
            <button type="submit" form="renew-form" className={modalPrimaryBtn} disabled={submitting || quoting || !quote?.allowed}>
              <ArrowUpRight className="w-4 h-4" />
              {submitting
                ? 'Upgrading…'
                : !quote?.allowed
                  ? 'Upgrade'
                  : quote.netPayable <= 0
                    ? 'Upgrade · covered by credit'
                    : payNow
                      ? `Upgrade & record ${fmtMoney(amtNum || 0)}`
                      : `Upgrade · ${fmtMoney(quote.netPayable)} pending`}
            </button>
          ) : (
            <button type="submit" form="renew-form" className={modalPrimaryBtn} disabled={submitting || loadingPlans || !planId}>
              <RefreshCw className={`w-4 h-4 ${submitting ? 'animate-spin' : ''}`} />
              {submitting ? 'Renewing…' : payNow && !isFree ? `Renew & record ${fmtMoney(amtNum || 0)}` : 'Renew · invoice pending'}
            </button>
          )}
        </>
      }
    >
      <form id="renew-form" onSubmit={submit} className="space-y-4" noValidate>
        {canUpgrade && (
          <Segmented<RenewMode>
            id="renew-mode"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setErrors({});
              setQuote(null);
              // In upgrade mode start on the first plan that is actually an upgrade
              if (m === 'UPGRADE') {
                const firstUp = visiblePlans.find((p) => p.isActive && isUpgradeOption(p));
                if (firstUp) setPlanId(firstUp.id);
              } else pickPlan(currentSub?.planId || planId, currentSub?.billingCycle || cycle);
            }}
            options={[
              { value: 'RENEW', label: 'Renew next period' },
              { value: 'UPGRADE', label: 'Upgrade now' },
            ]}
          />
        )}

        {mode === 'RENEW' && queuedNote && (
          <div className="flex gap-2.5 rounded-2xl border border-primary/20 bg-primary-light/40 dark:bg-primary/10 px-3.5 py-2.5 text-[12.5px] text-gyment-text">
            <Info className="w-4 h-4 mt-0.5 text-primary-dark dark:text-primary shrink-0" />
            <span>{queuedNote}</span>
          </div>
        )}

        <div>
          <span className={modalLabel}>Plan</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {loadingPlans && visiblePlans.length === 0
              ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-[66px] rounded-xl bg-primary/5 animate-pulse" />)
              : visiblePlans.map((p) => {
                  const active = p.id === planId;
                  const pr = cycle === 'YEARLY' ? Number(p.yearlyPrice) : Number(p.monthlyPrice);
                  const isCurrent = p.id === currentSub?.planId && cycle === currentSub?.billingCycle;
                  const locked = mode === 'UPGRADE' && (!p.isActive || !isUpgradeOption(p));
                  return (
                    <motion.button
                      key={p.id}
                      type="button"
                      whileTap={locked ? undefined : { scale: 0.97 }}
                      disabled={locked}
                      onClick={() => (mode === 'UPGRADE' ? setPlanId(p.id) : pickPlan(p.id))}
                      className={`relative text-left rounded-xl border px-3 py-2.5 transition-colors ${locked ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'} ${
                        active && !locked ? 'border-primary bg-primary-light/70 dark:bg-primary/15' : 'border-primary/15 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] hover:border-primary/40'
                      }`}
                    >
                      {isCurrent && <span className="absolute -top-2 left-2.5 px-1.5 rounded-full bg-gyment-text text-white dark:bg-white dark:text-black text-[10px] font-semibold leading-4">Current</span>}
                      {active && !locked && (
                        <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center">
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                      )}
                      <div className="text-[13px] font-semibold text-gyment-text pr-5 truncate">
                        {p.name}
                        {!p.isActive && <span className="ml-1 text-[10.5px] font-medium text-gyment-muted">(disabled)</span>}
                      </div>
                      <div className="text-[15px] font-semibold text-gyment-text tabular-nums">
                        {fmtMoney(pr)}
                        <span className="text-[11.5px] font-normal text-gyment-muted">/{cycle === 'YEARLY' ? 'yr' : 'mo'}</span>
                      </div>
                    </motion.button>
                  );
                })}
          </div>
          {err('plan')}
        </div>

        {mode === 'UPGRADE' ? (
          <div className="space-y-3">
            <div className="sm:w-[220px]">
              <span className={modalLabel}>Billing</span>
              <Segmented<BillingCycle>
                id="upgrade-cycle"
                value={cycle}
                onChange={setCycle}
                options={[
                  { value: 'MONTHLY', label: 'Monthly' },
                  { value: 'YEARLY', label: 'Yearly' },
                ]}
              />
            </div>
            <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] p-3.5 min-h-[92px]">
              {quoting && !quote ? (
                <div className="flex items-center gap-2 text-[13px] text-gyment-muted">
                  <Loader2 className="w-4 h-4 animate-spin" /> Working out the credit…
                </div>
              ) : quote && !quote.allowed ? (
                <div className="flex gap-2.5 text-[13px] text-gyment-text">
                  <Info className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
                  <span>{quote.reason}</span>
                </div>
              ) : quote ? (
                <div className={`space-y-1.5 text-[13px] transition-opacity ${quoting ? 'opacity-60' : ''}`}>
                  <div className="flex justify-between">
                    <span className="text-gyment-muted">{quote.newPlanName} · {quote.cycle === 'YEARLY' ? 'yearly' : 'monthly'}</span>
                    <span className="tabular-nums text-gyment-text">{fmtMoney(quote.newPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gyment-muted">
                      Credit · {quote.daysRemaining} of {quote.totalDays} days left on {quote.currentPlanName}
                    </span>
                    <span className="tabular-nums text-primary-dark dark:text-primary">− {fmtMoney(quote.credit)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-primary/10 font-semibold">
                    <span className="text-gyment-text">Due now</span>
                    <span className="tabular-nums text-gyment-text text-[15px]">{fmtMoney(quote.netPayable)}</span>
                  </div>
                  <p className="m-0 pt-1 text-[12px] text-gyment-muted">
                    New period starts today and runs to {fmtDate(quote.newEnds)}. The {quote.currentPlanName} period closes now; its payments stay on record.
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <>
        <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_1fr] gap-3">
          <div>
            <span className={modalLabel}>Billing</span>
            <Segmented<BillingCycle>
              id="renew-cycle"
              value={cycle}
              onChange={(c) => {
                setCycle(c);
                pickPlan(planId, c);
              }}
              options={[
                { value: 'MONTHLY', label: 'Monthly' },
                { value: 'YEARLY', label: 'Yearly' },
              ]}
            />
          </div>
          <div>
            <label htmlFor="renew-start" className={modalLabel}>Starts</label>
            <DateField
              id="renew-start"
              value={start}
              onChange={(v) => {
                setStart(v);
                setErrors((x) => ({ ...x, start: undefined }));
              }}
              min={dayjs(todayIST()).subtract(30, 'day').format('YYYY-MM-DD')}
              presets={[
                { label: 'Today', value: todayIST() },
                ...(queuedStart
                  ? [{ label: 'After queued renewal', value: queuedStart }]
                  : currentSub?.renewalDate && dayjs(currentSub.renewalDate).format('YYYY-MM-DD') > todayIST()
                    ? [{ label: 'When current ends', value: dayjs(currentSub.renewalDate).format('YYYY-MM-DD') }]
                    : []),
              ]}
              error={!!errors.start}
            />
            {err('start')}
          </div>
          <div>
            <span className={modalLabel}>Ends</span>
            <div className={`${modalField} flex items-center text-gyment-muted bg-primary-light/30`}>{end ? fmtDate(end) : '—'}</div>
          </div>
        </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="renew-price" className={modalLabel}>Invoice amount</label>
              {plan && priceNum !== listPrice && (
                <button type="button" onClick={() => pickPlan(planId)} className="text-[11.5px] font-semibold text-primary-dark cursor-pointer">
                  Reset to {fmtMoney(listPrice)}
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted text-[14px]">₹</span>
              <input
                id="renew-price"
                inputMode="decimal"
                value={price}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d.]/g, '');
                  setPrice(v);
                  setAmount(v);
                }}
                className={`${modalField} pl-7 font-semibold tabular-nums ${errors.price ? modalFieldError : ''}`}
              />
            </div>
            {errors.price ? err('price') : priceNum < listPrice && priceNum >= 0 && price !== '' && (
              <p className="m-0 mt-1 text-[12px] text-gyment-muted">Discount of {fmtMoney(listPrice - priceNum)} on list price.</p>
            )}
          </div>
          <div>
            <label htmlFor="renew-notes" className={modalLabel}>
              Note <span className="font-normal text-gyment-muted">(optional)</span>
            </label>
            <input id="renew-notes" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} className={modalField} placeholder="e.g. Diwali discount" />
          </div>
        </div>
          </>
        )}

        {(mode === 'UPGRADE' ? !!quote?.allowed && quote.netPayable > 0 : !isFree) && (
          <div className="rounded-2xl border border-primary/15 bg-white/55 dark:bg-white/[0.03] overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <div>
                <div className="text-[13.5px] font-semibold text-gyment-text">Payment received now</div>
                <div className="text-[12px] text-gyment-muted">
                  {payNow ? 'A receipt is created with the invoice.' : 'Invoice stays pending — record payment later.'}
                </div>
              </div>
              <Toggle checked={payNow} onChange={setPayNow} label="Payment received now" />
            </div>
            <AnimatePresence initial={false}>
              {payNow && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-primary/10">
                    <div className="pt-2">
                      <MethodPicker value={method} onChange={(m) => { setMethod(m); setErrors((x) => ({ ...x, reference: undefined })); }} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-[130px_1fr_150px] gap-3">
                      <div>
                        <label htmlFor="renew-amt" className={modalLabel}>Amount</label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted text-[14px]">₹</span>
                          <input id="renew-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} className={`${modalField} pl-7 tabular-nums ${errors.amount ? modalFieldError : ''}`} />
                        </div>
                        {err('amount')}
                      </div>
                      <div>
                        <label htmlFor="renew-ref" className={modalLabel}>{METHOD_META[method].refLabel}</label>
                        <input id="renew-ref" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} className={`${modalField} ${errors.reference ? modalFieldError : ''}`} placeholder={METHOD_META[method].refPlaceholder} />
                        {err('reference')}
                      </div>
                      <div>
                        <label htmlFor="renew-paid" className={modalLabel}>Received on</label>
                        <DateField id="renew-paid" value={paidAt} max={todayIST()} min={dayjs(todayIST()).subtract(365, 'day').format('YYYY-MM-DD')} presets={[{ label: 'Today', value: todayIST() }, { label: 'Yesterday', value: dayjs(todayIST()).subtract(1, 'day').format('YYYY-MM-DD') }]} onChange={setPaidAt} error={!!errors.paidAt} />
                        {err('paidAt')}
                      </div>
                    </div>
                    {Number.isFinite(amtNum) && amtNum > 0 && amtNum < payTotal && (
                      <p className="m-0 text-[12px] text-sky-700 dark:text-sky-300">Part payment — {fmtMoney(payTotal - amtNum)} stays due on the invoice.</p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </form>
    </ModalShell>
  );
};
