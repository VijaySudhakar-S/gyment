'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Info, Loader2, Plus, X } from 'lucide-react';
import { ModalShell, Toggle, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { DURATION_PRESETS, FEATURE_SUGGESTIONS, durationLabel, perMonth } from '@/constants/members';
import { membershipPlansApi } from '@/lib/api/gymadmin/membershipPlans.api';
import { fmtMoney } from '@/lib/formatters';
import type { FormErrors } from '@/types/listUi';
import type { PlanFormModalProps } from '@/types/membershipsUi';

type Field = 'name' | 'durationMonths' | 'price' | 'admissionFee' | 'description' | 'features';
const empty = { name: '', durationMonths: 1, customMonths: '', price: '', admissionFee: '', description: '', features: [] as string[], isActive: true };

/** Create, edit or duplicate a membership plan. */
export function PlanFormModal({ open, plan, copyOf, onClose, onSaved }: PlanFormModalProps) {
  const { message } = App.useApp();
  const isEdit = !!plan;
  const [f, setF] = useState(empty);
  const [featureDraft, setFeatureDraft] = useState('');
  const [errors, setErrors] = useState<FormErrors<Field>>({});
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const src = plan ?? copyOf ?? null;
      setErrors({});
      setFeatureDraft('');
      setF(
        src
          ? {
              name: plan ? src.name : `${src.name} (copy)`,
              durationMonths: src.durationMonths,
              customMonths: DURATION_PRESETS.some((d) => d.months === src.durationMonths) ? '' : String(src.durationMonths),
              price: String(src.price),
              admissionFee: src.admissionFee ? String(src.admissionFee) : '',
              description: src.description ?? '',
              features: [...src.features],
              isActive: plan ? src.isActive : true,
            }
          : empty,
      );
    }
  }

  const set = <K extends keyof typeof empty>(k: K, v: (typeof empty)[K]) => {
    setF((s) => ({ ...s, [k]: v }));
    if (errors[k as Field]) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const months = f.customMonths ? Number(f.customMonths) : f.durationMonths;
  const price = Number(f.price);
  const custom = !!f.customMonths || !DURATION_PRESETS.some((d) => d.months === f.durationMonths);

  const addFeature = (raw: string) => {
    const v = raw.trim().slice(0, 60);
    if (!v || f.features.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    if (f.features.length >= 12) return setErrors((e) => ({ ...e, features: 'Add up to 12 features.' }));
    set('features', [...f.features, v]);
    setFeatureDraft('');
  };

  const validate = () => {
    const e: FormErrors<Field> = {};
    if (f.name.trim().length < 2) e.name = 'Enter a plan name.';
    if (!Number.isInteger(months) || months < 1 || months > 36) e.durationMonths = 'Pick 1–36 months.';
    if (f.price === '' || !Number.isFinite(price) || price < 0) e.price = 'Enter the price.';
    if (f.admissionFee !== '' && (!Number.isFinite(Number(f.admissionFee)) || Number(f.admissionFee) < 0)) e.admissionFee = 'Enter a valid amount.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    const payload = {
      name: f.name.trim(),
      durationMonths: months,
      price,
      admissionFee: f.admissionFee === '' ? 0 : Number(f.admissionFee),
      description: f.description.trim() || null,
      features: featureDraft.trim() ? [...f.features, featureDraft.trim()] : f.features,
      isActive: f.isActive,
    };
    try {
      setBusy(true);
      const r = isEdit ? await membershipPlansApi.updatePlan(plan!.id, payload) : await membershipPlansApi.createPlan(payload);
      if (r.status && r.data) {
        message.success(r.message || 'Saved');
        onSaved(r.data);
        onClose();
      }
    } catch (err) {
      const x = err as { field?: Field | null; message?: string };
      if (x.field) setErrors({ [x.field]: x.message });
      else message.error(x.message || 'Could not save the plan');
    } finally {
      setBusy(false);
    }
  };

  const err = (k: Field) => errors[k] && <p className="m-0 mt-1.5 text-[12px] text-danger">{errors[k]}</p>;
  const pill = (active: boolean) =>
    `h-9 px-3.5 rounded-full text-[13px] font-medium border cursor-pointer transition-colors ${active ? 'bg-primary text-white border-primary' : 'border-primary/20 text-gyment-text hover:border-primary/50'}`;

  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={isEdit ? `Edit ${plan!.name}` : copyOf ? 'Duplicate plan' : 'New membership plan'}
      subtitle={isEdit ? 'Changes apply to new sign-ups and renewals. Current members keep what they paid.' : 'A package you sell to members, e.g. Monthly, Quarterly, Annual.'}
      width={600}
      footer={
        <div className="flex items-center gap-2">
          <label className="mr-auto inline-flex items-center gap-2.5 text-[13px] text-gyment-text cursor-pointer">
            <Toggle checked={f.isActive} onChange={(v) => set('isActive', v)} label="Available for new members" />
            Available for new members
          </label>
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="plan-form" className={modalPrimaryBtn} disabled={busy}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} {isEdit ? 'Save changes' : 'Create plan'}
          </button>
        </div>
      }
    >
      <form id="plan-form" onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label htmlFor="pf-name" className={modalLabel}>
            Plan name
          </label>
          <input id="pf-name" value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={60} placeholder="Quarterly Gold" className={`${modalField} ${errors.name ? modalFieldError : ''}`} />
          {err('name')}
        </div>

        <div>
          <span className={modalLabel}>Duration</span>
          <div className="flex flex-wrap items-center gap-2">
            {DURATION_PRESETS.map((d) => (
              <button key={d.months} type="button" className={pill(!custom && f.durationMonths === d.months)} onClick={() => setF((s) => ({ ...s, durationMonths: d.months, customMonths: '' }))}>
                {d.label}
              </button>
            ))}
            <div className="inline-flex items-center gap-2">
              <input
                aria-label="Custom months"
                inputMode="numeric"
                value={f.customMonths}
                onChange={(e) => set('customMonths', e.target.value.replace(/\D/g, '').slice(0, 2))}
                placeholder="Other"
                className={`${modalField} !w-[84px] text-center ${custom ? '!border-primary' : ''} ${errors.durationMonths ? modalFieldError : ''}`}
              />
              <span className="text-[13px] text-gyment-muted">months</span>
            </div>
          </div>
          {err('durationMonths')}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pf-price" className={modalLabel}>
              Price
            </label>
            <div className="relative">
              <span className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
              <input id="pf-price" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value.replace(/[^\d.]/g, ''))} placeholder="2,999" className={`${modalField} !pl-8 ${errors.price ? modalFieldError : ''}`} />
            </div>
            {errors.price ? err('price') : <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">{price > 0 && months > 1 ? `≈ ${fmtMoney(perMonth(price, months))} a month` : `For ${durationLabel(months || 1)}`}</p>}
          </div>
          <div>
            <label htmlFor="pf-fee" className={modalLabel}>
              Joining fee <span className="text-gyment-muted font-normal">(optional)</span>
            </label>
            <div className="relative">
              <span className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
              <input id="pf-fee" inputMode="decimal" value={f.admissionFee} onChange={(e) => set('admissionFee', e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" className={`${modalField} !pl-8 ${errors.admissionFee ? modalFieldError : ''}`} />
            </div>
            {errors.admissionFee ? err('admissionFee') : <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">Charged once, when a new member joins.</p>}
          </div>
        </div>

        <div>
          <label htmlFor="pf-desc" className={modalLabel}>
            Short description <span className="text-gyment-muted font-normal">(optional)</span>
          </label>
          <textarea id="pf-desc" rows={2} maxLength={300} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Best value for regulars." className={`${modalField} !h-auto py-2.5 resize-none`} />
        </div>

        <div>
          <span className={modalLabel}>What’s included</span>
          <div className="flex gap-2">
            <input
              aria-label="Add a feature"
              value={featureDraft}
              onChange={(e) => setFeatureDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addFeature(featureDraft);
                }
              }}
              placeholder="Type and press Enter"
              className={`${modalField} ${errors.features ? modalFieldError : ''}`}
            />
            <button type="button" onClick={() => addFeature(featureDraft)} className="h-10 w-10 shrink-0 rounded-full border border-primary/20 flex items-center justify-center text-primary-dark hover:border-primary/50 cursor-pointer" aria-label="Add feature">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          {err('features')}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <AnimatePresence initial={false}>
              {f.features.map((x) => (
                <motion.span key={x} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="inline-flex items-center gap-1 h-7 pl-3 pr-1 rounded-full bg-primary text-white text-[12px] font-medium">
                  {x}
                  <button type="button" aria-label={`Remove ${x}`} onClick={() => set('features', f.features.filter((y) => y !== x))} className="w-5 h-5 rounded-full hover:bg-white/20 flex items-center justify-center cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </motion.span>
              ))}
            </AnimatePresence>
            {FEATURE_SUGGESTIONS.filter((s) => !f.features.includes(s)).slice(0, 6).map((s) => (
              <button key={s} type="button" onClick={() => addFeature(s)} className="h-7 px-3 rounded-full border border-dashed border-primary/30 text-[12px] text-gyment-muted hover:text-gyment-text hover:border-primary/60 cursor-pointer">
                + {s}
              </button>
            ))}
          </div>
        </div>

        {isEdit && plan!.activeMembers > 0 && (
          <div className="flex gap-2.5 rounded-xl bg-sky-50 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/20 p-3 text-[12.5px] text-sky-800 dark:text-sky-200">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            {plan!.activeMembers} member{plan!.activeMembers === 1 ? ' is' : 's are'} on this plan right now. Their current period and amount don’t change.
          </div>
        )}
      </form>
    </ModalShell>
  );
}
