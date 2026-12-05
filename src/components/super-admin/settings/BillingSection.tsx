'use client';

import React, { useMemo, useState } from 'react';
import { App } from 'antd';
import { modalField, modalFieldError } from '@/components/shared/ModalShell';
import { settingsApi, type SettingsData } from '@/lib/api/superadmin/settings.api';
import type { BillingSettings } from '@/types/subscription';
import type { FieldErrors } from '@/types/superAdminUi';
import { UPI_RE, errOf, Field, Panel, SaveBar, Stepper } from '@/components/super-admin/settings/SettingsKit';

export function BillingSection({ data, onSaved }: { data: SettingsData; onSaved: (b: BillingSettings) => void }) {
  const { message } = App.useApp();
  const initial = useMemo(
    () => ({ graceDays: data.billing.graceDays, dueSoonDays: data.billing.dueSoonDays, upiId: data.billing.upiId ?? '', payeeName: data.billing.payeeName ?? '', bankDetails: data.billing.bankDetails ?? '' }),
    [data.billing],
  );
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const dirty = (Object.keys(initial) as (keyof typeof initial)[]).some((k) => String(f[k]) !== String(initial[k]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const upi = f.upiId.trim();
    if (upi && !UPI_RE.test(upi)) {
      setErrors({ upiId: 'This doesn’t look like a UPI ID — e.g. gyment@okaxis' });
      return;
    }
    setErrors({});
    try {
      setSaving(true);
      const r = await settingsApi.saveBilling({ graceDays: f.graceDays, dueSoonDays: f.dueSoonDays, upiId: upi || null, payeeName: f.payeeName.trim() || null, bankDetails: f.bankDetails.trim() || null });
      if (r.status && r.data) {
        onSaved(r.data);
        setF({ graceDays: r.data.graceDays, dueSoonDays: r.data.dueSoonDays, upiId: r.data.upiId ?? '', payeeName: r.data.payeeName ?? '', bankDetails: r.data.bankDetails ?? '' });
        message.success('Billing settings saved');
      }
    } catch (err) {
      message.error(errOf(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Panel title="Billing & payments" subtitle="How long gyms get after their plan ends, and where they should send money." footer={<SaveBar dirty={dirty} saving={saving} onReset={() => { setF(initial); setErrors({}); }} />}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-primary/10 p-4">
            <div className="text-[13.5px] font-medium text-gyment-text">Grace period</div>
            <p className="m-0 mt-1 mb-3 text-[12.5px] text-gyment-muted">After a plan ends, the gym can still log in for this many days. Then it is suspended.</p>
            <Stepper id="bill-grace" value={f.graceDays} onChange={(v) => setF({ ...f, graceDays: v })} min={0} max={60} unit={f.graceDays === 1 ? 'day' : 'days'} />
          </div>
          <div className="rounded-2xl border border-primary/10 p-4">
            <div className="text-[13.5px] font-medium text-gyment-text">Renewal reminder</div>
            <p className="m-0 mt-1 mb-3 text-[12.5px] text-gyment-muted">Show “renewal due” in notifications and the gym’s banner this many days before the plan ends.</p>
            <Stepper id="bill-due" value={f.dueSoonDays} onChange={(v) => setF({ ...f, dueSoonDays: v })} min={1} max={30} unit={f.dueSoonDays === 1 ? 'day' : 'days'} />
          </div>
        </div>

        <div className="pt-1">
          <div className="text-[13.5px] font-semibold text-gyment-text">Where gyms pay you</div>
          <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">Printed on every invoice that still has money due.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field id="bill-upi" label="UPI ID" hint="e.g. gyment@okaxis" error={errors.upiId}>
            <input id="bill-upi" value={f.upiId} onChange={(e) => setF({ ...f, upiId: e.target.value })} placeholder="yourname@bank" className={`${modalField} ${errors.upiId ? modalFieldError : ''}`} />
          </Field>
          <Field id="bill-payee" label="Account / payee name" hint="The name gyms will see when they pay.">
            <input id="bill-payee" value={f.payeeName} onChange={(e) => setF({ ...f, payeeName: e.target.value })} placeholder="Gyment Technologies" className={modalField} />
          </Field>
        </div>
        <Field id="bill-bank" label="Bank details (optional)" hint="Account number, IFSC and branch — for gyms that pay by bank transfer.">
          <textarea id="bill-bank" rows={3} value={f.bankDetails} onChange={(e) => setF({ ...f, bankDetails: e.target.value })} placeholder={'A/C 1234567890\nIFSC HDFC0001234\nHDFC Bank, Anna Nagar'} className={`${modalField} !h-auto py-2.5 resize-y`} />
        </Field>
      </Panel>
    </form>
  );
}
