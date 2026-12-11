'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Toggle } from '@/components/shared/ModalShell';
import { PERMISSION_GROUPS, type StaffPermissions } from '@/constants/staffPermissions';
import { refreshPermissions, usePermissions } from '@/hooks/usePermissions';
import { apiClient } from '@/lib/api/axiosClient';
import { SettingsSkeleton } from './SettingsKit';

const same = (a: StaffPermissions, b: StaffPermissions) => JSON.stringify(a) === JSON.stringify(b);

/** Trainer app switches (trainers only ever see members assigned to them). */
const TRAINER_SWITCHES: { key: keyof StaffPermissions['trainer']; label: string; hint: string }[] = [
  { key: 'checkin', label: 'Check in their members', hint: 'Mark today’s visit for members assigned to them.' },
  { key: 'phone', label: 'See member phone numbers', hint: 'Call or WhatsApp their members from the trainer app.' },
  { key: 'health', label: 'Edit health notes', hint: 'Update injuries and medical notes. They can always read them.' },
];

/** Owner: what front-desk staff may do. Applies to every receptionist login straight away. */
export function StaffPermissionsSection() {
  const { message } = App.useApp();
  const perm = usePermissions();
  const loaded = perm.staff;
  const [v, setV] = useState<StaffPermissions | null>(null);
  const [base, setBase] = useState<StaffPermissions | null>(null);
  const [seen, setSeen] = useState<StaffPermissions | null>(null);
  const [saving, setSaving] = useState(false);
  if (loaded && seen !== loaded) {
    setSeen(loaded);
    if (!v || (base && same(v, base))) {
      setV(loaded);
      setBase(loaded);
    }
  }
  if (!v) return <SettingsSkeleton fields={6} />;

  const dirty = !!base && !same(v, base);
  const set = (k: keyof StaffPermissions['allow'], on: boolean) => setV((x) => (x ? { ...x, allow: { ...x.allow, [k]: on } } : x));

  const save = async () => {
    setSaving(true);
    try {
      const r = await apiClient.put('/api/v1/gymadmin/settings/permissions', v);
      if (r.data?.status) {
        setBase(v);
        await refreshPermissions();
        message.success('Staff permissions saved — front desk sees the change right away');
      }
    } catch (e) {
      message.error((e as Error).message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="g-card p-0 overflow-hidden">
      <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-gyment-text/[0.06] flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-[#2fae68]/12 text-[#1f8954] flex items-center justify-center shrink-0"><ShieldCheck className="w-5 h-5" /></span>
        <div>
          <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Staff permissions</h2>
          <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">What receptionists and trainers can do. Receptionists can always check members in, add and edit members, collect dues and handle enquiries. Trainers only see members assigned to them.</p>
        </div>
      </div>

      <div className="px-5 sm:px-6 py-5 space-y-6">
        <div id="staff-perm-switches" className="scroll-mt-24" />
        <div>
          <h3 className="m-0 mb-2 text-[13px] font-semibold text-gyment-muted">Discount</h3>
          <div className="rounded-xl border border-gyment-text/[0.08]">
            <label className="flex items-center gap-3 px-4 py-3 cursor-pointer">
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-medium text-gyment-text">Give discounts</span>
                <span className="block text-[12.5px] text-gyment-muted">{v.allow['payments.discount'] ? 'When adding a member or renewing a plan.' : 'Off — front desk can’t give any discount.'}</span>
              </span>
              <Toggle checked={v.allow['payments.discount']} onChange={(on) => set('payments.discount', on)} label="Give discounts" />
            </label>
            {v.allow['payments.discount'] && (
              <div className="px-4 pb-3 -mt-1 flex flex-wrap items-center gap-2 text-[13px] text-gyment-text">
                Up to
                <span className="relative">
                  <span className="absolute z-10 left-3 top-1/2 -translate-y-1/2 text-gyment-muted pointer-events-none">₹</span>
                  <input inputMode="numeric" aria-label="Most discount per member" value={v.discountMax ? String(v.discountMax) : ''} placeholder="Any amount" onChange={(e) => setV((x) => (x ? { ...x, discountMax: Number(e.target.value.replace(/\D/g, '') || 0) } : x))} className="w-[130px] h-9 pl-7 pr-3 rounded-lg border border-gyment-text/10 bg-white dark:bg-white/[0.04] text-[14px] tabular-nums outline-none focus:border-primary" />
                </span>
                per member <span className="text-gyment-muted">(empty = any amount)</span>
              </div>
            )}
          </div>
        </div>
        {PERMISSION_GROUPS.map((g) => (
          <div key={g.title}>
            <h3 className="m-0 mb-2 text-[13px] font-semibold text-gyment-muted">{g.title}</h3>
            <div className="rounded-xl border border-gyment-text/[0.08] divide-y divide-gyment-text/[0.06]">
              {g.items.map((it) => (
                <div key={it.key}>
                  <label className="flex items-center gap-3 px-4 py-3 cursor-pointer">
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14px] font-medium text-gyment-text">{it.label}</span>
                      <span className="block text-[12.5px] text-gyment-muted">{it.hint}</span>
                    </span>
                    <Toggle checked={v.allow[it.key]} onChange={(on) => set(it.key, on)} label={it.label} />
                  </label>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div>
          <h3 className="m-0 mb-2 text-[13px] font-semibold text-gyment-muted">Trainers</h3>
          <div className="rounded-xl border border-gyment-text/[0.08] divide-y divide-gyment-text/[0.06]">
            {TRAINER_SWITCHES.map((t) => (
              <label key={t.key} className="flex items-center gap-3 px-4 py-3 cursor-pointer">
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-medium text-gyment-text">{t.label}</span>
                  <span className="block text-[12.5px] text-gyment-muted">{t.hint}</span>
                </span>
                <Toggle checked={v.trainer[t.key]} onChange={(on) => setV((x) => (x ? { ...x, trainer: { ...x.trainer, [t.key]: on } } : x))} label={t.label} />
              </label>
            ))}
          </div>
        </div>
        <p className="m-0 text-[12.5px] text-gyment-muted">Always owner-only: expenses & profit, staff logins, gym details, rules, the GYMENT subscription and this page.</p>
      </div>

      <div className="px-5 sm:px-6 py-3 border-t border-gyment-text/[0.06] flex items-center justify-end gap-2 bg-gyment-text/[0.015]">
        {dirty && <span className="mr-auto text-[12.5px] text-amber-700 dark:text-amber-300">You have unsaved changes</span>}
        {dirty && <button type="button" onClick={() => base && setV(base)} className="h-9 px-4 rounded-xl text-[13px] font-semibold text-gyment-muted hover:text-gyment-text cursor-pointer">Discard</button>}
        <button type="button" onClick={save} disabled={!dirty || saving} className="h-9 px-5 rounded-full bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save changes
        </button>
      </div>
    </section>
  );
}
