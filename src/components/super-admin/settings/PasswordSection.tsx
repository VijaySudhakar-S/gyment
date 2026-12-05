'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { Check } from 'lucide-react';
import { settingsApi } from '@/lib/api/superadmin/settings.api';
import type { FieldErrors } from '@/types/superAdminUi';
import { errOf, Field, Panel, SaveBar, PasswordInput } from '@/components/super-admin/settings/SettingsKit';

export function PasswordSection() {
  const { message } = App.useApp();
  const empty = { currentPassword: '', newPassword: '', confirmPassword: '' };
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const rules = [
    { ok: f.newPassword.length >= 8, text: 'At least 8 characters' },
    { ok: /[A-Za-z]/.test(f.newPassword) && /\d/.test(f.newPassword), text: 'A letter and a number' },
    { ok: !!f.newPassword && f.newPassword === f.confirmPassword, text: 'Both new passwords match' },
  ];
  const dirty = !!(f.currentPassword || f.newPassword || f.confirmPassword);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: FieldErrors = {};
    if (!f.currentPassword) er.currentPassword = 'Enter your current password.';
    if (!rules[0].ok || !rules[1].ok) er.newPassword = 'Use at least 8 characters with a letter and a number.';
    else if (!rules[2].ok) er.confirmPassword = 'The two new passwords don’t match.';
    setErrors(er);
    if (Object.keys(er).length) return;
    try {
      setSaving(true);
      const r = await settingsApi.changePassword(f);
      if (r.status) {
        setF(empty);
        message.success('Password changed. Use the new one next time you sign in.');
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
      <Panel title="Password" subtitle="Choose a password you don’t use anywhere else." footer={<SaveBar dirty={dirty} saving={saving} label="Change password" onReset={() => { setF(empty); setErrors({}); }} />}>
        <Field id="pw-current" label="Current password" error={errors.currentPassword}>
          <PasswordInput id="pw-current" value={f.currentPassword} onChange={(v) => setF({ ...f, currentPassword: v })} error={errors.currentPassword} autoComplete="current-password" />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field id="pw-new" label="New password" error={errors.newPassword}>
            <PasswordInput id="pw-new" value={f.newPassword} onChange={(v) => setF({ ...f, newPassword: v })} error={errors.newPassword} autoComplete="new-password" />
          </Field>
          <Field id="pw-confirm" label="Confirm new password" error={errors.confirmPassword}>
            <PasswordInput id="pw-confirm" value={f.confirmPassword} onChange={(v) => setF({ ...f, confirmPassword: v })} error={errors.confirmPassword} autoComplete="new-password" />
          </Field>
        </div>
        <ul className="m-0 p-0 list-none flex flex-wrap gap-x-5 gap-y-1.5">
          {rules.map((r) => (
            <li key={r.text} className={`inline-flex items-center gap-1.5 text-[12.5px] ${r.ok ? 'text-primary-dark dark:text-primary' : 'text-gyment-muted'}`}>
              <span className={`w-4 h-4 rounded-full flex items-center justify-center ${r.ok ? 'bg-primary text-white' : 'border border-gyment-muted/40'}`}>{r.ok && <Check className="w-3 h-3" />}</span>
              {r.text}
            </li>
          ))}
        </ul>
      </Panel>
    </form>
  );
}
