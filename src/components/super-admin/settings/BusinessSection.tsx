'use client';

import React, { useMemo, useState } from 'react';
import { App } from 'antd';
import { modalField, modalFieldError } from '@/components/shared/ModalShell';
import { settingsApi, type SettingsData } from '@/lib/api/superadmin/settings.api';
import type { FieldErrors } from '@/types/superAdminUi';
import { EMAIL_RE, PHONE_OK, errOf, Field, Panel, SaveBar } from '@/components/super-admin/settings/SettingsKit';

export function BusinessSection({ data, onSaved }: { data: SettingsData; onSaved: (d: SettingsData) => void }) {
  const { message } = App.useApp();
  const initial = useMemo(() => ({ ...data.business }), [data.business]);
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const dirty = f.platformName !== initial.platformName || f.supportEmail !== initial.supportEmail || f.supportPhone !== initial.supportPhone;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: FieldErrors = {};
    if (f.platformName.trim().length < 2) er.platformName = 'Enter your business name.';
    if (f.supportEmail.trim() && !EMAIL_RE.test(f.supportEmail.trim())) er.supportEmail = 'Enter a valid email.';
    if (f.supportPhone.trim() && !PHONE_OK(f.supportPhone)) er.supportPhone = 'Enter a valid 10-digit phone number.';
    setErrors(er);
    if (Object.keys(er).length) return;
    try {
      setSaving(true);
      const r = await settingsApi.updateBusiness({ platformName: f.platformName.trim(), supportEmail: f.supportEmail.trim(), supportPhone: f.supportPhone.trim() });
      if (r.status && r.data) {
        onSaved(r.data);
        setF({ ...r.data.business });
        message.success('Business details saved');
      }
    } catch (err) {
      const x = errOf(err);
      if (x.field) setErrors({ [x.field]: x.message });
      else message.error(x.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Panel title="Business details" subtitle="Your company name and support contact. They appear at the top and bottom of invoices." footer={<SaveBar dirty={dirty} saving={saving} onReset={() => { setF(initial); setErrors({}); }} />}>
        <Field id="biz-name" label="Business name" error={errors.platformName}>
          <input id="biz-name" value={f.platformName} onChange={(e) => setF({ ...f, platformName: e.target.value })} className={`${modalField} ${errors.platformName ? modalFieldError : ''}`} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field id="biz-email" label="Support email" hint="Where gyms can reach you." error={errors.supportEmail}>
            <input id="biz-email" type="email" value={f.supportEmail} onChange={(e) => setF({ ...f, supportEmail: e.target.value })} placeholder="support@yourcompany.com" className={`${modalField} ${errors.supportEmail ? modalFieldError : ''}`} />
          </Field>
          <Field id="biz-phone" label="Support phone" error={errors.supportPhone}>
            <input id="biz-phone" type="tel" inputMode="tel" value={f.supportPhone} onChange={(e) => setF({ ...f, supportPhone: e.target.value })} placeholder="98765 43210" className={`${modalField} ${errors.supportPhone ? modalFieldError : ''}`} />
          </Field>
        </div>
        <div className="rounded-2xl bg-primary/[0.04] dark:bg-white/[0.03] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gyment-muted">Invoice header preview</div>
          <div className="mt-2 text-[18px] font-bold text-primary-dark dark:text-primary">{f.platformName || 'Your business'}</div>
          <div className="text-[12.5px] text-gyment-muted">{[f.supportEmail, f.supportPhone].filter(Boolean).join(' · ') || 'Add a support email or phone'}</div>
        </div>
      </Panel>
    </form>
  );
}
