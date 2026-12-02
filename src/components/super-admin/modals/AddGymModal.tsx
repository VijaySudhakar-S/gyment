'use client';

import React, { useState, useEffect } from 'react';
import { Modal, App, Input, Select, Button } from 'antd';
import { Copy, CheckCircle2, AlertTriangle } from 'lucide-react';
import { gymsApi } from '@/lib/api/superadmin/gyms.api';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { AddGymModalProps } from '@/types/modals';

interface CreatedGymInfo {
  gymName: string;
  adminEmail: string;
  generatedPassword: string | null;
  gymCode: string;
  linkedToExistingAccount: boolean;
  totalGymsForAdmin: number;
}

export const AddGymModal: React.FC<AddGymModalProps> = ({ open, onClose, onSuccess }) => {
  const { message } = App.useApp();
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [status, setStatus] = useState<'ACTIVE' | 'TRIAL'>('ACTIVE');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [planList, setPlanList] = useState<PlanData[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(false);
  const [createdGymInfo, setCreatedGymInfo] = useState<CreatedGymInfo | null>(null);
  const [copiedField, setCopiedField] = useState<'email' | 'password' | null>(null);
  const [existingAccountInfo, setExistingAccountInfo] = useState<{ name: string; gymCount: number; gyms: { gymName: string }[] } | null>(null);
  const [checkingAccount, setCheckingAccount] = useState(false);
  const checkTimeout = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const fetchPlans = async () => {
      if (open && planList.length === 0) {
        setIsLoadingPlans(true);
        try {
          const res = await plansApi.getAll();
          const plans = Array.isArray(res?.data) ? res.data : [];
          const activePlans = plans.filter((p: PlanData) => p.isActive);
          setPlanList(activePlans);
          if (activePlans.length > 0) {
            setSelectedPlanId(activePlans[0].id);
          }
        } catch {
          message.error('Failed to load plans');
        } finally {
          setIsLoadingPlans(false);
        }
      }
    };
    fetchPlans();
  }, [open, planList.length]);

  const resetForm = () => {
    setName('');
    setLocation('');
    setAdminName('');
    setAdminEmail('');
    setAdminPhone('');
    setPassword('');
    setBillingCycle('MONTHLY');
    setStatus('ACTIVE');
    setCreatedGymInfo(null);
    setExistingAccountInfo(null);
    if (checkTimeout.current) clearTimeout(checkTimeout.current);
  };

  // Debounced account check on email/phone change
  const triggerAccountCheck = React.useCallback((email: string, phone: string) => {
    if (checkTimeout.current) clearTimeout(checkTimeout.current);
    setExistingAccountInfo(null);
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    if (!cleanEmail && !cleanPhone) return;
    checkTimeout.current = setTimeout(async () => {
      setCheckingAccount(true);
      try {
        const res = await gymsApi.checkAccount({ email: cleanEmail || undefined, phone: cleanPhone || undefined });
        if (res?.data?.exists) {
          setExistingAccountInfo({
            name: res.data.account.name,
            gymCount: res.data.account.gymCount,
            gyms: res.data.account.gyms ?? [],
          });
        } else {
          setExistingAccountInfo(null);
        }
      } catch {
        setExistingAccountInfo(null);
      } finally {
        setCheckingAccount(false);
      }
    }, 600);
  }, []);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleCopy = async (text: string, field: 'email' | 'password') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      message.error('Failed to copy to clipboard');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !adminName.trim() || !adminEmail.trim() || !adminPhone.trim() || !selectedPlanId) {
      message.error('Please fill in all required fields');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^\+?[\d\s-]{10,}$/;

    if (!emailRegex.test(adminEmail.trim())) {
      message.error('Please enter a valid email address');
      return;
    }

    if (!phoneRegex.test(adminPhone.trim())) {
      message.error('Please enter a valid phone number (min 10 digits)');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await gymsApi.create({
        name: name.trim(),
        location: location.trim() || 'Main Branch',
        adminName: adminName.trim(),
        adminEmail: adminEmail.trim(),
        adminPhone: adminPhone.trim(),
        planId: selectedPlanId,
        billingCycle,
        status,
        password: password.trim() || undefined,
      });

      if (res.status && res.data) {
        const data = res.data as any;
        setCreatedGymInfo({
          gymName: name.trim(),
          adminEmail: adminEmail.trim(),
          generatedPassword: data.generatedPassword ?? null,
          gymCode: data.code || '',
          linkedToExistingAccount: data.linkedToExistingAccount === true,
          totalGymsForAdmin: data.totalGymsForAdmin ?? 1,
        });

        if (onSuccess) {
          await onSuccess();
        }
      }
    } catch (err: any) {
      message.error(err?.response?.data?.message || err?.message || 'Failed to create gym');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Credentials success screen
  if (createdGymInfo) {
    return (
      <Modal
        open={open}
        onCancel={handleClose}
        footer={null}
        width={520}
        centered
        closable={false}
        title={
          <div className="pt-1">
            <h2 className="text-base font-bold text-gyment-text m-0">Gym Created Successfully</h2>
            <p className="text-xs text-gyment-muted mt-0.5">
              Save these credentials — the password won't be shown again
            </p>
          </div>
        }
      >
        <div className="pt-4 space-y-4">
          {createdGymInfo.linkedToExistingAccount ? (
            <div className="flex items-start gap-3 p-3.5 bg-blue-50 border border-blue-200 rounded-xl">
              <CheckCircle2 className="w-4.5 h-4.5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-blue-800 font-semibold m-0">Linked to existing account</p>
                <p className="text-xs text-blue-700 mt-0.5 m-0">
                  This gym has been linked to the existing admin account. The admin can log in with their <strong>existing password</strong>.
                  {createdGymInfo.totalGymsForAdmin > 1 && 'This account now has multiple gyms.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-xl">
              <AlertTriangle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 m-0">
                Copy these credentials and share them with the gym owner. <strong>This password will not be shown again.</strong>
              </p>
            </div>
          )}

          <div className="bg-gyment-bg border border-gyment-border rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold text-gyment-muted uppercase tracking-wider">
              Gym: <span className="text-gyment-text normal-case font-bold">{createdGymInfo.gymName}</span>
              {createdGymInfo.gymCode && (
                <span className="ml-2 text-emerald-600">({createdGymInfo.gymCode})</span>
              )}
            </div>

            <div className="space-y-2">
              <div>
                <div className="text-[11px] font-bold text-gyment-muted mb-1">LOGIN EMAIL</div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-[13px] font-mono bg-white border border-gyment-border rounded-lg px-3 py-2 text-gyment-text">
                    {createdGymInfo.adminEmail}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(createdGymInfo.adminEmail, 'email')}
                    className="p-2 hover:bg-white border border-gyment-border rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedField === 'email' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4 text-gyment-muted" />
                    )}
                  </button>
                </div>
              </div>

              {!createdGymInfo.linkedToExistingAccount && createdGymInfo.generatedPassword && (
                <div>
                  <div className="text-[11px] font-bold text-gyment-muted mb-1">TEMPORARY PASSWORD</div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-[13px] font-mono bg-white border border-gyment-border rounded-lg px-3 py-2 text-gyment-text tracking-wider">
                      {createdGymInfo.generatedPassword}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(createdGymInfo.generatedPassword!, 'password')}
                      className="p-2 hover:bg-white border border-gyment-border rounded-lg transition-colors cursor-pointer"
                    >
                      {copiedField === 'password' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4 text-gyment-muted" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {createdGymInfo.linkedToExistingAccount && (
                <div className="p-2.5 bg-blue-50 border border-blue-100 rounded-lg">
                  <p className="text-[11px] text-blue-700 m-0">
                    Password: <span className="font-bold">existing account credentials apply</span> — no new password was created.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="text-xs text-gyment-muted bg-gyment-bg p-3 rounded-lg border border-gyment-border">
            Login URL: <span className="font-mono font-semibold text-gyment-text">/gym-admin</span>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-gyment-border">
            <Button
              type="primary"
              onClick={handleClose}
              className="min-w-30"
            >
              Done
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      footer={null}
      width={600}
      centered
      title={
        <div className="pt-1">
          <h2 className="text-base font-bold text-gyment-text m-0">Add Gym</h2>
          <p className="text-xs text-gyment-muted mt-0.5">
            Register a new gym on the GYMENT platform with an Admin user and subscription plan
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="pt-4 space-y-4">
        {/* Gym Information */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gyment-muted uppercase tracking-wider m-0">
            Gym Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gyment-text">Gym Name *</label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Flex Arena Gym"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gyment-text">Location / Branch</label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Jubilee Hills, Hyderabad"
              />
            </div>
          </div>
        </div>

        {/* Primary Admin Information */}
        <div className="space-y-3 pt-2 border-t border-gyment-border">
          <h3 className="text-xs font-bold text-gyment-muted uppercase tracking-wider m-0">
            Gym Owner / Admin Credentials
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gyment-text">Admin Name *</label>
              <Input
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="e.g. Rajesh Kumar"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gyment-text">Admin Email *</label>
              <Input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => { setAdminEmail(e.target.value); triggerAccountCheck(e.target.value, adminPhone); }}
                placeholder="admin@flexarena.com"
                suffix={checkingAccount ? <span className='text-xs text-gyment-muted'>checking...</span> : undefined}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gyment-text">Admin Phone Number *</label>
              <Input
                type="tel"
                required
                value={adminPhone}
                onChange={(e) => { setAdminPhone(e.target.value); triggerAccountCheck(adminEmail, e.target.value); }}
                placeholder="+91 98765 43210"
              />
            </div>

            {existingAccountInfo && (
              <div className="sm:col-span-2 p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-blue-600 text-sm font-black">{existingAccountInfo.gymCount}</span>
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-blue-800 m-0">
                    Existing account found — <span className="font-black">{existingAccountInfo.name}</span>
                  </p>
                  <p className="text-xs text-blue-700 mt-0.5 m-0">
                    This account already manages {existingAccountInfo.gymCount} gym{existingAccountInfo.gymCount !== 1 ? 's' : ''}.
                    The new gym will be <strong>linked</strong> to this account — no new login will be created.
                    {existingAccountInfo.gyms.length > 0 && (
                      <> Current gyms: {existingAccountInfo.gyms.map((g: {gymName: string}) => g.gymName).join(', ')}.</>
                    )}
                  </p>
                </div>
              </div>
            )}

            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gyment-text">
                Initial Admin Password{' '}
                <span className="font-normal text-gyment-muted">(leave blank to auto-generate)</span>
              </label>
              <Input.Password
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to generate a secure password"
              />
            </div>
          </div>
        </div>

        {/* Plan & Subscription */}
        <div className="space-y-3 pt-2 border-t border-gyment-border">
          <h3 className="text-xs font-bold text-gyment-muted uppercase tracking-wider m-0">
            Subscription Plan Selection
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5 sm:col-span-1">
              <label className="text-xs font-bold text-gyment-text">Select Plan *</label>
              <Select
                loading={isLoadingPlans}
                value={selectedPlanId || undefined}
                onChange={(val) => setSelectedPlanId(val)}
                className="w-full text-xs"
                options={planList.map((p) => ({
                  value: p.id,
                  label: `${p.name} (₹${p.monthlyPrice}/mo)`,
                }))}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gyment-text">Billing Cycle</label>
              <Select
                value={billingCycle}
                onChange={(val) => setBillingCycle(val)}
                className="w-full text-xs"
                options={[
                  { value: 'MONTHLY', label: 'Monthly' },
                  { value: 'YEARLY', label: 'Yearly' },
                ]}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gyment-text">Initial Status</label>
              <Select
                value={status}
                onChange={(val) => setStatus(val)}
                className="w-full text-xs"
                options={[
                  { value: 'ACTIVE', label: 'Active Subscription' },
                  { value: 'TRIAL', label: 'Trial Period' },
                ]}
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-gyment-border flex justify-end gap-2.5">
          <Button onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={isSubmitting}
          >
            {isSubmitting ? 'Creating Gym...' : 'Create Gym'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
