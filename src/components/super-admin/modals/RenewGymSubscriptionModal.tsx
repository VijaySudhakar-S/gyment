import React, { useState, useEffect } from 'react';
import { Modal, Form, Select, DatePicker, Input, Button, App } from 'antd';
import dayjs from 'dayjs';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { subscriptionsApi } from '@/lib/api/superadmin/subscriptions.api';
import { RefreshCw, Calendar, CreditCard } from 'lucide-react';
import { fmtRs } from '@/lib/formatters';

interface RenewGymSubscriptionModalProps {
  open: boolean;
  onClose: () => void;
  gymId: string | null;
  gymName?: string;
  currentSub?: {
    planId: string;
    planName: string;
    billingCycle: 'MONTHLY' | 'YEARLY';
    renewalDate: string | Date;
    price: number;
  } | null;
  onSuccess: () => void;
}

export const RenewGymSubscriptionModal: React.FC<RenewGymSubscriptionModalProps> = ({
  open,
  onClose,
  gymId,
  gymName,
  currentSub,
  onSuccess,
}) => {
  const { message } = App.useApp();
  const [plans, setPlans] = useState<PlanData[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [renewPlanId, setRenewPlanId] = useState<string>('');
  const [renewBillingCycle, setRenewBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [renewStartDate, setRenewStartDate] = useState<string>('');
  const [renewEndDate, setRenewEndDate] = useState<string>('');
  const [renewPrice, setRenewPrice] = useState<number | string>('');
  const [renewPaymentMethod, setRenewPaymentMethod] = useState<string>('Bank Transfer');
  const [renewNotes, setRenewNotes] = useState<string>('');

  useEffect(() => {
    if (open) {
      const loadPlans = async () => {
        try {
          setLoadingPlans(true);
          const res = await plansApi.getAll();
          if (res.status && Array.isArray(res.data)) {
            const activePlans = res.data.filter((p) => p.isActive);
            setPlans(activePlans);
          }
        } catch (err) {
          console.error('Failed to load plans:', err);
        } finally {
          setLoadingPlans(false);
        }
      };
      loadPlans();
    }
  }, [open]);

  useEffect(() => {
    if (open && gymId) {
      const defaultPlanId = currentSub?.planId || (plans[0]?.id || '');
      const defaultCycle: 'MONTHLY' | 'YEARLY' = currentSub?.billingCycle || 'MONTHLY';

      // Start date: if current renewal date is in the future, use that, else today
      const today = dayjs();
      const currentRenewal = currentSub?.renewalDate ? dayjs(currentSub.renewalDate) : null;
      const startDate = currentRenewal && currentRenewal.isAfter(today) ? currentRenewal : today;
      const formattedStart = startDate.format('YYYY-MM-DD');

      const renewalDate = defaultCycle === 'YEARLY'
        ? startDate.add(1, 'year')
        : startDate.add(1, 'month');
      const formattedEnd = renewalDate.format('YYYY-MM-DD');

      const matchingPlan = plans.find((p) => p.id === defaultPlanId);
      const initialPrice = matchingPlan
        ? (defaultCycle === 'YEARLY' ? Number(matchingPlan.yearlyPrice) : Number(matchingPlan.monthlyPrice))
        : (currentSub?.price || 0);

      setRenewPlanId(defaultPlanId);
      setRenewBillingCycle(defaultCycle);
      setRenewStartDate(formattedStart);
      setRenewEndDate(formattedEnd);
      setRenewPrice(initialPrice);
      setRenewPaymentMethod('Bank Transfer');
      setRenewNotes('');
    }
  }, [open, gymId, currentSub, plans]);

  const handlePlanChange = (selectedId: string) => {
    setRenewPlanId(selectedId);
    const chosenPlan = plans.find((p) => p.id === selectedId);
    if (chosenPlan) {
      const price = renewBillingCycle === 'YEARLY' ? Number(chosenPlan.yearlyPrice) : Number(chosenPlan.monthlyPrice);
      setRenewPrice(price);
      if (renewStartDate) {
        const start = dayjs(renewStartDate);
        const end = renewBillingCycle === 'YEARLY' ? start.add(1, 'year') : start.add(1, 'month');
        setRenewEndDate(end.format('YYYY-MM-DD'));
      }
    }
  };

  const handleCycleChange = (selectedCycle: 'MONTHLY' | 'YEARLY') => {
    setRenewBillingCycle(selectedCycle);
    const chosenPlan = plans.find((p) => p.id === renewPlanId);
    if (chosenPlan) {
      const price = selectedCycle === 'YEARLY' ? Number(chosenPlan.yearlyPrice) : Number(chosenPlan.monthlyPrice);
      setRenewPrice(price);
    }
    if (renewStartDate) {
      const start = dayjs(renewStartDate);
      const end = selectedCycle === 'YEARLY' ? start.add(1, 'year') : start.add(1, 'month');
      setRenewEndDate(end.format('YYYY-MM-DD'));
    }
  };

  const handleStartDateChange = (val: dayjs.Dayjs | null) => {
    if (!val) return;
    const formattedStart = val.format('YYYY-MM-DD');
    setRenewStartDate(formattedStart);
    const end = renewBillingCycle === 'YEARLY' ? val.add(1, 'year') : val.add(1, 'month');
    setRenewEndDate(end.format('YYYY-MM-DD'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gymId) return;
    if (!renewPlanId) {
      message.error('Please select a SaaS plan');
      return;
    }
    if (!renewStartDate || !renewEndDate) {
      message.error('Please enter start date');
      return;
    }

    try {
      setSubmitting(true);
      const res = await subscriptionsApi.renew({
        gymId,
        planId: renewPlanId,
        billingCycle: renewBillingCycle,
        startDate: renewStartDate,
        renewalDate: renewEndDate,
        price: Number(renewPrice) || 0,
        paymentMethod: renewPaymentMethod,
        notes: renewNotes,
      });

      if (res.status) {
        message.success('Subscription renewed successfully');
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      message.error(err.message || 'Failed to renew subscription');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPlanObj = plans.find((p) => p.id === renewPlanId);
  const standardFee = selectedPlanObj
    ? (renewBillingCycle === 'YEARLY' ? Number(selectedPlanObj.yearlyPrice) : Number(selectedPlanObj.monthlyPrice))
    : 0;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={500}
      centered
      destroyOnHidden
      className="clean-member-modal"
      title={
        <div className="pt-1">
          <h3 className="text-base font-bold text-gyment-text m-0">Renew Gym Subscription</h3>
          <p className="text-xs text-gyment-muted mt-0.5">
            Record manual SaaS subscription renewal for <b className="text-gyment-text">{gymName || 'Gym'}</b>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[calc(85vh-80px)]">
        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto px-1 pt-2 pb-3 space-y-4 pr-2 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
          {/* SaaS Plan Selection */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-gyment-text">
              SaaS Plan <span className="text-rose-500">*</span>
            </label>
            <Select
              value={renewPlanId || undefined}
              loading={loadingPlans}
              onChange={handlePlanChange}
              placeholder="Select SaaS Plan"
              className="w-full h-10"
              options={plans.map((p) => ({
                label: `${p.name} — ${fmtRs(Number(p.monthlyPrice))}/mo (${fmtRs(Number(p.yearlyPrice))}/yr)`,
                value: p.id,
              }))}
            />
          </div>

          {/* Billing Cycle Radio / Selector */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-gyment-text">
              Billing Cycle <span className="text-rose-500">*</span>
            </label>
            <Select
              value={renewBillingCycle}
              onChange={handleCycleChange}
              className="w-full h-10"
              options={[
                { label: 'Monthly Cycle (billed monthly)', value: 'MONTHLY' },
                { label: 'Yearly Cycle (billed annually)', value: 'YEARLY' },
              ]}
            />
          </div>

          {/* Dates: Start Date to End Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gyment-text">
                  Start Date <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => handleStartDateChange(dayjs())}
                  className="text-[10.5px] font-semibold text-emerald-600 hover:underline cursor-pointer"
                >
                  Today
                </button>
              </div>
              <DatePicker
                className="w-full h-10"
                value={renewStartDate ? dayjs(renewStartDate) : null}
                onChange={handleStartDateChange}
                format="YYYY-MM-DD"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gyment-text">End Date</label>
                <span className="text-[10px] font-semibold text-gyment-muted">
                  Auto (Plan Duration)
                </span>
              </div>
              <Input
                disabled
                value={renewEndDate ? dayjs(renewEndDate).format('YYYY-MM-DD') : '—'}
                className="bg-neutral-100 text-gyment-text cursor-not-allowed font-medium h-10 rounded-lg"
              />
            </div>
          </div>

          {/* Amount to Collect with Quick Full Standard Fee Action */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gyment-text">
                Fee Collected (₹) <span className="text-rose-500">*</span>
              </label>
              {selectedPlanObj && (
                <button
                  type="button"
                  onClick={() => setRenewPrice(standardFee)}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                >
                  Standard Fee ({fmtRs(standardFee)})
                </button>
              )}
            </div>

            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-sm text-gyment-muted pointer-events-none">
                ₹
              </span>
              <Input
                type="number"
                min="0"
                value={renewPrice}
                onChange={(e) => setRenewPrice(Number(e.target.value) || 0)}
                className="pl-7 text-sm font-semibold h-10 rounded-lg"
                placeholder="0"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-gyment-text">Payment Method</label>
            <Select
              value={renewPaymentMethod}
              onChange={setRenewPaymentMethod}
              className="w-full h-10"
              options={[
                { label: '🏦 Bank Transfer / NEFT / IMPS', value: 'Bank Transfer' },
                { label: '📱 Direct UPI / QR Code', value: 'UPI' },
                { label: '💵 Cash Received', value: 'Cash' },
                { label: '💳 Debit / Credit Card', value: 'Card' },
                { label: '🎁 Complimentary / Promotion', value: 'Complimentary' },
              ]}
            />
          </div>

          {/* Notes */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-gyment-text">Transaction Notes / Reference</label>
            <Input.TextArea
              rows={2}
              value={renewNotes}
              onChange={(e) => setRenewNotes(e.target.value)}
              placeholder="E.g. Bank Ref #UTR1234567, Cash receipt #881..."
              className="rounded-lg text-xs"
            />
          </div>
        </div>

        {/* Sticky Actions Footer */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gyment-border bg-white sticky bottom-0 z-10">
          <Button onClick={onClose} disabled={submitting} className="h-10 rounded-lg font-semibold text-xs px-4">
            Cancel
          </Button>
          <button
            type="submit"
            disabled={submitting || !renewPlanId || !renewStartDate}
            className="inline-flex items-center gap-1.5 px-4 h-10 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition shadow-xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${submitting ? 'animate-spin' : ''}`} />
            <span>{submitting ? 'Renewing...' : `Confirm Renewal (${fmtRs(Number(renewPrice) || 0)})`}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
