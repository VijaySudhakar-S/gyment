'use client';

import { usePermissions } from '@/hooks/usePermissions';
import React, { useState } from 'react';
import { Select } from 'antd';
import { Loader2 } from 'lucide-react';
import { ModalShell, Segmented, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { PAY_METHODS, durationLabel } from '@/constants/members';
import { fmtMoney } from '@/lib/formatters';
import type { MemberPayMethod, PlanOption } from '@/types/memberships';
import type { MemberToolModalProps } from '@/types/membershipsUi';

/** Switch the running plan from today. Unused paid days become credit on the new plan. */
export function ChangePlanModal({ open, member: m, plans, onClose, act }: MemberToolModalProps & { plans: PlanOption[] }) {
  const [planId, setPlanId] = useState('');
  const [discount, setDiscount] = useState('');
  const canDiscount = usePermissions().can('payments.discount');
  const [paid, setPaid] = useState('');
  const [method, setMethod] = useState<MemberPayMethod>('CASH');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(false);
  const options = plans.filter((p) => p.id !== m?.current?.plan.id);
  const pv = m?.switchPreview;
  const plan = options.find((p) => p.id === planId) ?? null;
  const credit = pv?.credit ?? 0;
  const extra = Number(discount || 0);
  const total = plan ? Math.max(0, plan.price - Math.min(plan.price, credit + extra)) : 0;

  if (open !== was) {
    setWas(open);
    if (open) {
      setPlanId('');
      setDiscount('');
      setPaid('');
      setMethod('CASH');
      setErr('');
    }
  }

  const pick = (id: string) => {
    setPlanId(id);
    const p = options.find((x) => x.id === id);
    if (p) setPaid(String(Math.max(0, p.price - Math.min(p.price, credit + extra))));
    setErr('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan) return setErr('Choose the new plan.');
    const n = Number(paid || 0);
    if (n < 0 || n > total) return setErr(`Enter an amount between ₹0 and ${fmtMoney(total)}.`);
    setBusy(true);
    try {
      if (await act({ action: 'change_plan', planId: plan.id, discount: extra || undefined, paidAmount: n, paymentMethod: method })) onClose();
    } catch (x) {
      setErr((x as Error).message || 'Could not change the plan');
    } finally {
      setBusy(false);
    }
  };

  const blocked = !m?.current ? 'There’s no running plan. Use Renew instead.' : m.upcoming ? 'A renewal is already booked after this plan. Cancel it first, or change the plan when it starts.' : null;

  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onClose}
      title="Change plan"
      subtitle={m?.current ? `Now on ${m.current.plan.name} · the new plan starts today` : undefined}
      width={520}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="cp-f" className={modalPrimaryBtn} disabled={busy || !!blocked}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Change plan
          </button>
        </div>
      }
    >
      {blocked ? (
        <p className="m-0 text-[13.5px] text-gyment-muted">{blocked}</p>
      ) : (
        <form id="cp-f" onSubmit={submit} className="space-y-4">
          {pv && (
            <div className="rounded-2xl bg-primary/[0.05] dark:bg-white/[0.03] p-4 text-[13px] text-gyment-text">
              Used {pv.usedDays} of {pv.totalDays} days (worth {fmtMoney(pv.usedValue)}).{' '}
              {credit > 0 ? (
                <>
                  <b className="text-[#1f8954]">{fmtMoney(credit)}</b> unused credit goes to the new plan.
                </>
              ) : pv.closeBalance > 0 ? (
                <>
                  <b className="text-danger">{fmtMoney(pv.closeBalance)}</b> stays due on the old plan for the days used.
                </>
              ) : (
                'No credit left on the old plan.'
              )}
            </div>
          )}
          <div>
            <label htmlFor="cp-plan" className={modalLabel}>New plan</label>
            <Select
              id="cp-plan"
              value={planId || undefined}
              onChange={pick}
              placeholder="Choose the new plan"
              className="w-full gyment-select"
              style={{ height: 40 }}
              options={options.map((p) => ({ value: p.id, label: `${p.name} — ${fmtMoney(p.price)} · ${durationLabel(p.durationMonths)}` }))}
            />
          </div>
          {plan && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cp-d" className={modalLabel}>Extra discount</label>
                  <div className="relative">
                    <span className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
                    <input id="cp-d" inputMode="decimal" disabled={!canDiscount} value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ''))} className={`${modalField} !pl-8`} placeholder="0" />
                  </div>
                  {!canDiscount && <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">🔒 Restricted by your gym owner</p>}
                </div>
                <div>
                  <label htmlFor="cp-p" className={modalLabel}>Collect now</label>
                  <div className="relative">
                    <span className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
                    <input id="cp-p" inputMode="decimal" value={paid} onChange={(e) => { setPaid(e.target.value.replace(/[^\d.]/g, '')); setErr(''); }} className={`${modalField} !pl-8 ${err ? modalFieldError : ''}`} />
                  </div>
                </div>
              </div>
              <p className="m-0 text-[13px] text-gyment-muted">
                New plan bill: <b className="text-gyment-text">{fmtMoney(total)}</b>
                {credit > 0 && <> (after {fmtMoney(Math.min(plan.price, credit))} credit)</>}
                {Number(paid || 0) < total && <> · {fmtMoney(total - Number(paid || 0))} will be due</>}
              </p>
              {Number(paid || 0) > 0 && <Segmented<MemberPayMethod> id="cp-m" value={method} onChange={setMethod} options={PAY_METHODS.map((x) => ({ value: x.value, label: x.label }))} />}
            </>
          )}
          {err && <p className="m-0 text-[12.5px] text-danger">{err}</p>}
        </form>
      )}
    </ModalShell>
  );
}
