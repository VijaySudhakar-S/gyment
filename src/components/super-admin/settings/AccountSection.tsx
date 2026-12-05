'use client';

import React, { useMemo, useState } from 'react';
import { App } from 'antd';
import { modalField, modalFieldError } from '@/components/shared/ModalShell';
import { settingsApi, type SettingsData } from '@/lib/api/superadmin/settings.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { nameInitials } from '@/components/super-admin/sidebar/navigation';
import type { FieldErrors } from '@/types/superAdminUi';
import { EMAIL_RE, PHONE_OK, errOf, Field, Panel, SaveBar } from '@/components/super-admin/settings/SettingsKit';

export function AccountSection({ data, onSaved }: { data: SettingsData; onSaved: (d: SettingsData) => void }) {
  const { message } = App.useApp();
  const initial = useMemo(() => ({ name: data.me?.name ?? '', email: data.me?.email ?? '', mobile: data.me?.mobile ?? '' }), [data.me]);
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const dirty = f.name !== initial.name || f.email !== initial.email || f.mobile !== initial.mobile;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: FieldErrors = {};
    if (f.name.trim().length < 2) er.name = 'Enter your name.';
    if (!EMAIL_RE.test(f.email.trim())) er.email = 'Enter a valid email address.';
    if (!PHONE_OK(f.mobile)) er.mobile = 'Enter a valid 10-digit mobile number.';
    setErrors(er);
    if (Object.keys(er).length) return;
    try {
      setSaving(true);
      const r = await settingsApi.updateProfile({ name: f.name.trim(), email: f.email.trim(), mobile: f.mobile.trim() });
      if (r.status && r.data) {
        onSaved(r.data);
        const me = r.data.me;
        if (me) {
          setF({ name: me.name, email: me.email, mobile: me.mobile });
          const u = tokenStorage.getUser<Record<string, unknown>>() ?? {};
          tokenStorage.setUser({ ...u, name: me.name, email: me.email });
        }
        message.success('Your details were saved');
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
      <Panel title="My account" subtitle="Your details as a super admin. You sign in with this email." footer={<SaveBar dirty={dirty} saving={saving} onReset={() => { setF(initial); setErrors({}); }} />}>
        <div className="flex items-center gap-4">
          <span className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center text-[18px] font-semibold">{nameInitials(f.name)}</span>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-gyment-text truncate">{f.name || '—'}</div>
            <div className="text-[12.5px] text-gyment-muted">
              Super admin{data.me?.lastLogin ? ` · last sign-in ${new Date(data.me.lastLogin).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}
            </div>
          </div>
        </div>
        <Field id="acc-name" label="Full name" error={errors.name}>
          <input id="acc-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" className={`${modalField} ${errors.name ? modalFieldError : ''}`} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field id="acc-email" label="Email" hint="Used to sign in." error={errors.email}>
            <input id="acc-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" className={`${modalField} ${errors.email ? modalFieldError : ''}`} />
          </Field>
          <Field id="acc-mobile" label="Mobile" error={errors.mobile}>
            <input id="acc-mobile" type="tel" inputMode="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} autoComplete="tel" placeholder="98765 43210" className={`${modalField} ${errors.mobile ? modalFieldError : ''}`} />
          </Field>
        </div>
      </Panel>
    </form>
  );
}
