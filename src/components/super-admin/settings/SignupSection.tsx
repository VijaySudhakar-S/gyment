'use client';

import React, { useMemo, useState } from 'react';
import { App } from 'antd';
import { Toggle, modalField, modalFieldError } from '@/components/shared/ModalShell';
import { settingsApi, type SettingsData } from '@/lib/api/superadmin/settings.api';
import type { FieldErrors } from '@/types/superAdminUi';
import { errOf, Field, Panel, SaveBar } from '@/components/super-admin/settings/SettingsKit';

const TOP = '';

/** Settings → Sign-ups: can gym owners create their own trial account from the landing page? */
export function SignupSection({ data, onSaved }: { data: SettingsData; onSaved: (d: SettingsData) => void }) {
  const { message } = App.useApp();
  const s = data.signup;
  const initial = useMemo(() => ({ enabled: s?.enabled ?? true, trialDays: String(s?.trialDays ?? 14), trialPlanId: s?.trialPlanId ?? TOP }), [s]);
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const dirty = f.enabled !== initial.enabled || f.trialDays !== initial.trialDays || f.trialPlanId !== initial.trialPlanId;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const days = Number(f.trialDays);
    if (!Number.isInteger(days) || days < 1 || days > 90) { setErrors({ trialDays: 'Enter 1–90 days.' }); return; }
    setErrors({});
    try {
      setSaving(true);
      const r = await settingsApi.updateSignup({ enabled: f.enabled, trialDays: days, trialPlanId: f.trialPlanId || null });
      if (r.status && r.data) {
        onSaved(r.data);
        message.success('Sign-up settings saved');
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
      <Panel
        title="Sign-ups"
        subtitle="Gym owners can create their own account from the website and start a free trial. You’ll see them in Gyms with a “Self signup” badge."
        footer={<SaveBar dirty={dirty} saving={saving} onReset={() => { setF(initial); setErrors({}); }} />}
      >
        <label className="flex items-center justify-between gap-4 rounded-2xl border border-gyment-border dark:border-white/10 p-4 cursor-pointer">
          <span>
            <span className="block text-[14px] font-semibold text-gyment-text">Allow new gyms to sign up</span>
            <span className="block text-[12.5px] text-gyment-muted">When off, the Sign up buttons are hidden and new sign-ups are refused.</span>
          </span>
          <Toggle checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} label="Allow sign-ups" />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field id="su-days" label="Free trial length (days)" hint="Most products use 14 days." error={errors.trialDays}>
            <input id="su-days" type="number" inputMode="numeric" min={1} max={90} value={f.trialDays} onChange={(e) => setF({ ...f, trialDays: e.target.value })} className={`${modalField} ${errors.trialDays ? modalFieldError : ''}`} />
          </Field>
          <Field id="su-plan" label="Trial plan" hint={`New trials get: ${s?.trialPlanName ?? '—'}`} error={errors.trialPlanId}>
            <select id="su-plan" value={f.trialPlanId} onChange={(e) => setF({ ...f, trialPlanId: e.target.value })} className={`${modalField} ${errors.trialPlanId ? modalFieldError : ''}`}>
              <option value={TOP}>Top plan (all features)</option>
              {(s?.plans ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>

        <p className="m-0 text-[12.5px] text-gyment-muted">
          When a trial ends, the gym sees how to pay (Billing &amp; payments) and is paused after the grace period — the same as any unpaid subscription.
        </p>
      </Panel>
    </form>
  );
}
