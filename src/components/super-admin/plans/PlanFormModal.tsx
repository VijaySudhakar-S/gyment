'use client';

import React, { useState, useEffect } from 'react';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { plansApi } from '@/lib/api/superadmin/plans.api';
import { fmtRs } from '@/lib/formatters';
import {
  ModalShell,
  Segmented,
  modalCancelBtn,
  modalField,
  modalFieldError,
  modalLabel,
  modalPrimaryBtn,
} from '@/components/shared/ModalShell';
import { PlanFormModalProps } from '@/types/modals';

export const PlanFormModal: React.FC<PlanFormModalProps> = ({
  open,
  onClose,
  onSuccess,
  planToEdit,
}) => {
  const { message } = App.useApp();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState<string>('');
  const [yearlyPrice, setYearlyPrice] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        if (planToEdit) {
          setName(planToEdit.name || '');
          setDescription(planToEdit.description || '');
          setMonthlyPrice(String(planToEdit.monthlyPrice ?? ''));
          setYearlyPrice(String(planToEdit.yearlyPrice ?? ''));
          setIsActive(planToEdit.isActive ?? true);
        } else {
          setName('');
          setDescription('');
          setMonthlyPrice('');
          setYearlyPrice('');
          setIsActive(true);
        }
        setErrors({});
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [planToEdit, open]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) {
      newErrors.name = 'Plan name is required';
    }
    if (!monthlyPrice) {
      newErrors.monthlyPrice = 'Monthly price is required';
    } else if (Number(monthlyPrice) <= 0) {
      newErrors.monthlyPrice = 'Monthly price must be greater than 0';
    }
    if (!yearlyPrice) {
      newErrors.yearlyPrice = 'Yearly price is required';
    } else if (Number(yearlyPrice) <= 0) {
      newErrors.yearlyPrice = 'Yearly price must be greater than 0';
    }
    return newErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});

    try {
      setIsSubmitting(true);
      if (planToEdit) {
        await plansApi.update(planToEdit.id, {
          name: name.trim(),
          description: description.trim() || null,
          monthlyPrice: Number(monthlyPrice),
          yearlyPrice: Number(yearlyPrice),
          isActive,
        });
        message.success('Plan updated successfully');
      } else {
        await plansApi.create({
          name: name.trim(),
          description: description.trim() || null,
          monthlyPrice: Number(monthlyPrice),
          yearlyPrice: Number(yearlyPrice),
          isActive,
        });
        message.success('Plan created successfully');
      }
      onSuccess?.();
      onClose(true); // signal parent that save happened
    } catch (error: unknown) {
      const err = error as Record<string, unknown>;
      const response = err?.response as Record<string, unknown>;
      const responseData = response?.data as Record<string, unknown>;
      const msg = (responseData?.message as string) || (err?.message as string) || 'Failed to save plan';
      message.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const monthly = Number(monthlyPrice);
  const yearly = Number(yearlyPrice);
  const annualIfMonthly = monthly * 12;
  const yearlySavingPct =
    monthly > 0 && yearly > 0 && yearly < annualIfMonthly
      ? Math.round(((annualIfMonthly - yearly) / annualIfMonthly) * 100)
      : null;
  const hasNoAnnualDiscount = monthly > 0 && yearly > 0 && yearly >= annualIfMonthly;

  const priceInput = (value: string, set: (v: string) => void, clear: string[]) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val === '' || /^\d+(\.\d{0,2})?$/.test(val)) {
      set(val);
      setErrors((prev) => ({ ...prev, ...Object.fromEntries(clear.map((k) => [k, ''])) }));
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={() => onClose()}
      width={560}
      title={planToEdit ? `Edit ${planToEdit.name}` : 'Create plan'}
      subtitle={planToEdit ? 'Update the name, pricing or availability.' : 'Set a name and price. You can choose features next.'}
      footer={
        <>
          <button type="button" onClick={() => onClose()} disabled={isSubmitting} className={modalCancelBtn}>
            Cancel
          </button>
          <button type="submit" form="plan-form" disabled={isSubmitting} className={modalPrimaryBtn}>
            {isSubmitting && <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />}
            {isSubmitting ? 'Saving…' : planToEdit ? 'Save changes' : 'Create plan'}
          </button>
        </>
      }
    >
      <form id="plan-form" onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label htmlFor="plan-name" className={modalLabel}>Plan name</label>
          <input
            id="plan-name"
            autoFocus
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((p) => ({ ...p, name: '' }));
            }}
            placeholder="e.g. Growth"
            className={`${modalField} ${errors.name ? modalFieldError : ''}`}
          />
          {errors.name && <p className="m-0 mt-1 text-[12px] text-danger">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="plan-desc" className={modalLabel}>
            Description <span className="font-normal text-gyment-muted">· optional</span>
          </label>
          <textarea
            id="plan-desc"
            rows={2}
            maxLength={300}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Who is this plan for?"
            className={`${modalField} h-auto py-2.5 resize-none`}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          {[
            { id: 'monthly', label: 'Monthly price', value: monthlyPrice, set: setMonthlyPrice, err: errors.monthlyPrice, clear: ['monthlyPrice', 'yearlyPrice'], ph: '999' },
            { id: 'yearly', label: 'Yearly price', value: yearlyPrice, set: setYearlyPrice, err: errors.yearlyPrice, clear: ['yearlyPrice'], ph: '9999' },
          ].map((f) => (
            <div key={f.id}>
              <label htmlFor={`plan-${f.id}`} className={modalLabel}>{f.label}</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] text-gyment-muted">₹</span>
                <input
                  id={`plan-${f.id}`}
                  inputMode="decimal"
                  value={f.value}
                  onChange={priceInput(f.value, f.set, f.clear)}
                  placeholder={f.ph}
                  className={`${modalField} pl-7 tabular-nums ${f.err ? modalFieldError : ''}`}
                />
              </div>
              {f.err && <p className="m-0 mt-1 text-[12px] text-danger">{f.err}</p>}
            </div>
          ))}
        </div>

        {/* Pricing helper */}
        <AnimatePresence initial={false}>
          {monthly > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-[12.5px] ${
                  hasNoAnnualDiscount ? 'bg-warning-light text-warning' : 'bg-primary-light/70 text-primary-dark'
                }`}
              >
                <span>
                  {yearlySavingPct !== null
                    ? `Yearly saves ${yearlySavingPct}% vs paying monthly (${fmtRs(annualIfMonthly)}/yr).`
                    : hasNoAnnualDiscount
                    ? 'Yearly price is not cheaper than 12 months.'
                    : `12 months at this price = ${fmtRs(annualIfMonthly)}.`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setYearlyPrice(String(Math.round(monthly * 10)));
                    setErrors((p) => ({ ...p, yearlyPrice: '' }));
                  }}
                  className="font-semibold underline-offset-2 hover:underline cursor-pointer"
                >
                  Use 2 months free ({fmtRs(Math.round(monthly * 10))})
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div>
          <span className={modalLabel}>Availability</span>
          <Segmented
            id="plan-availability"
            value={isActive ? 'live' : 'off'}
            onChange={(v) => setIsActive(v === 'live')}
            options={[
              { value: 'live', label: 'Live · gyms can subscribe' },
              { value: 'off', label: 'Disabled' },
            ]}
          />
        </div>
      </form>
    </ModalShell>
  );
};
