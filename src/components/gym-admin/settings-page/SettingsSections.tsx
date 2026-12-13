'use client';

import React, { useState } from 'react';
import { App, DatePicker, TimePicker } from 'antd';
import dayjs from 'dayjs';
import { CalendarOff, Check, Clock, Eye, EyeOff, ImagePlus, IndianRupee, Lock, Plus, Store, Trash2, X } from 'lucide-react';
import { GymHero } from './GymHero';
import { Field, inputCls, SettingsSkeleton, Section, Stepper } from './SettingsKit';
import { Toggle } from '@/components/shared/ModalShell';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useApi } from '@/hooks/useApi';
import { resetGymPayInfo } from '@/hooks/useGymPayInfo';
import { useGymAdmin } from '@/context/GymAdminContext';
import { gymSettingsApi } from '@/lib/api/gymadmin/gymSettings.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { fmtDate, fmtMoney } from '@/lib/formatters';
import type { AccountData, BrandingData, GymProfileData, GymRules } from '@/types/gymSettings';

type Errs = Record<string, string | undefined>;

/** Shared form state: loaded value, edited value, dirty flag, save with field errors. */
function useForm<T extends object>(loaded: T | null | undefined) {
  const [form, setForm] = useState<T | null>(null);
  const [base, setBase] = useState<T | null>(null);
  const [errors, setErrors] = useState<Errs>({});
  const [saving, setSaving] = useState(false);
  // take fresh server data only when it actually changed (not after our own save)
  const [seen, setSeen] = useState<T | null>(null);
  if (loaded && seen !== loaded) {
    setSeen(loaded);
    if (form === null || JSON.stringify(form) === JSON.stringify(base)) {
      setBase(loaded);
      setForm(loaded);
    }
  }
  const dirty = !!form && !!base && JSON.stringify(form) !== JSON.stringify(base);
  const set = <K extends keyof T>(k: K, v: T[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    setErrors((e) => ({ ...e, [k as string]: undefined }));
  };
  const save = async (fn: (v: T) => Promise<{ status: boolean; message?: string; data?: T | null }>, ok: (m: string) => void) => {
    if (!form) return;
    setSaving(true);
    try {
      const r = await fn(form);
      if (r.status) {
        const next = (r.data as T) ?? form;
        setBase(next);
        setForm(next);
        ok(r.message || 'Saved');
      }
    } catch (e) {
      const x = e as { field?: string; message?: string };
      if (x.field) setErrors({ [x.field]: x.message });
      else setErrors({ _: x.message || 'Could not save' });
    } finally {
      setSaving(false);
    }
  };
  return { form, set, dirty, saving, errors, setErrors, save, reset: () => { setForm(base); setErrors({}); } };
}


/* ───────── Gym profile ───────── */

export function ProfileSection({ canEdit }: { canEdit: boolean }) {
  const { message } = App.useApp();
  const { setGymName } = useGymAdmin();
  const api = useApi(() => gymSettingsApi.profile(), []);
  const f = useForm<GymProfileData>(api.data);
  const v = f.form;
  if (!v) return <SettingsSkeleton hero fields={8} />;
  const dis = !canEdit;
  return (
    <>
    <GymHero v={v} canEdit={canEdit} />
    <Section
      title="Gym profile"
      hint="Shown on receipts and in WhatsApp messages to members."
      dirty={f.dirty}
      saving={f.saving}
      onReset={f.reset}
      readOnly={canEdit ? undefined : 'Only the gym owner can change these details.'}
      onSave={() => f.save(async (d) => { const r = await gymSettingsApi.saveProfile(d); if (r.status) { setGymName(d.gymName); resetGymPayInfo(); } return r; }, message.success)}
    >
      <div className="divide-y divide-gyment-text/[0.06] -my-2">
        <Group icon={Store} title="Basic details" hint="Your gym’s name and how members reach you.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
            <Field id="gp-name" label="Gym name" error={f.errors.gymName}><input id="gp-name" disabled={dis} value={v.gymName} onChange={(e) => f.set('gymName', e.target.value)} className={inputCls(f.errors.gymName)} /></Field>
            <Field id="gp-owner" label="Owner name" error={f.errors.ownerName}><input id="gp-owner" disabled={dis} value={v.ownerName} onChange={(e) => f.set('ownerName', e.target.value)} className={inputCls(f.errors.ownerName)} /></Field>
            <Field id="gp-phone" label="Gym mobile" error={f.errors.phone} hint="Shown on receipts. Members WhatsApp this number."><input id="gp-phone" disabled={dis} inputMode="tel" value={v.phone} onChange={(e) => f.set('phone', e.target.value)} className={inputCls(f.errors.phone)} /></Field>
            <Field id="gp-email" label="Email (optional)" error={f.errors.email}><input id="gp-email" disabled={dis} type="email" value={v.email} onChange={(e) => f.set('email', e.target.value)} className={inputCls(f.errors.email)} /></Field>
            <Field id="gp-address" label="Address" className="sm:col-span-2" hint="Members see this in their app."><input id="gp-address" disabled={dis} value={v.address} onChange={(e) => f.set('address', e.target.value)} className={inputCls()} placeholder="Street, area, city, pincode" /></Field>
          </div>
        </Group>

        <Group icon={Clock} title="Opening hours" hint="Members see if you’re open right now.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
            <Field id="gp-open" label="Opens at" error={f.errors.openTime}>
              <TimePicker id="gp-open" disabled={dis} use12Hours format="h:mm A" minuteStep={15} allowClear={false} value={dayjs(`2000-01-01T${v.openTime}`)} onChange={(t) => t && f.set('openTime', t.format('HH:mm'))} className="w-full h-10" />
            </Field>
            <Field id="gp-close" label="Closes at" error={f.errors.closeTime}>
              <TimePicker id="gp-close" disabled={dis} use12Hours format="h:mm A" minuteStep={15} allowClear={false} value={dayjs(`2000-01-01T${v.closeTime}`)} onChange={(t) => t && f.set('closeTime', t.format('HH:mm'))} className="w-full h-10" />
            </Field>
          </div>
          <WeekDays v={v} disabled={dis} onChange={(val) => f.set('weeklyOff', val)} />
        </Group>

        <Group icon={CalendarOff} title="Holidays" hint="Days the gym is closed, like festivals. Members see the upcoming ones.">
          <Holidays v={v} disabled={dis} error={f.errors.holidays} onChange={(val) => f.set('holidays', val)} />
        </Group>

        <Group icon={IndianRupee} title="How members pay you" hint="Added to receipts and payment reminders.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
            <Field id="gp-upi" label="UPI ID (optional)" error={f.errors.upiId} hint="e.g. vijaygym@okicici"><input id="gp-upi" disabled={dis} value={v.upiId} onChange={(e) => f.set('upiId', e.target.value.trim())} className={inputCls(f.errors.upiId)} placeholder="yourgym@okicici" /></Field>
            <Field id="gp-note" label="Payment note (optional)" hint="A line printed on every receipt."><input id="gp-note" disabled={dis} maxLength={120} value={v.paymentNote} onChange={(e) => f.set('paymentNote', e.target.value)} className={inputCls()} placeholder="Fees once paid are non-refundable." /></Field>
          </div>
        </Group>
      </div>
      {f.errors._ && <p className="m-0 mt-4 text-[12.5px] text-danger">{f.errors._}</p>}
    </Section>
    </>
  );
}

const WEEK = [{ d: 1, l: 'Mon' }, { d: 2, l: 'Tue' }, { d: 3, l: 'Wed' }, { d: 4, l: 'Thu' }, { d: 5, l: 'Fri' }, { d: 6, l: 'Sat' }, { d: 0, l: 'Sun' }];

/** One group of the profile form: icon + title + hint, fields full width below. */
function Group({ icon: Icon, title, hint, children }: { icon: React.ElementType; title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="py-6 space-y-4">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 shrink-0 rounded-xl bg-primary/10 text-primary-dark dark:text-primary flex items-center justify-center"><Icon className="w-5 h-5" /></span>
        <div className="min-w-0">
          <h3 className="m-0 text-[14.5px] font-semibold text-gyment-text">{title}</h3>
          <p className="m-0 mt-0.5 text-[12.5px] leading-snug text-gyment-muted">{hint}</p>
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Tap a day to switch it between Open and Closed. */
function WeekDays({ v, disabled, onChange }: { v: GymProfileData; disabled: boolean; onChange: (val: number[]) => void }) {
  const toggle = (d: number) => onChange(v.weeklyOff.includes(d) ? v.weeklyOff.filter((x) => x !== d) : [...v.weeklyOff, d].sort());
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-gyment-text">Open days</span>
        <span className="text-[12px] text-gyment-muted">Tap a day to mark it closed</span>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1.5 sm:gap-2">
        {WEEK.map(({ d, l }) => {
          const closed = v.weeklyOff.includes(d);
          return (
            <button
              key={d}
              type="button"
              disabled={disabled}
              aria-pressed={!closed}
              aria-label={`${l}: ${closed ? 'closed' : 'open'}`}
              onClick={() => toggle(d)}
              className={`h-16 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${closed ? 'border-red-500/25 bg-red-500/[0.06]' : 'border-primary/25 bg-primary/[0.06] hover:bg-primary/[0.1]'}`}
            >
              <span className="text-[13px] font-semibold text-gyment-text">{l}</span>
              <span className={`text-[11px] font-semibold ${closed ? 'text-red-600' : 'text-primary-dark dark:text-primary'}`}>{closed ? 'Closed' : 'Open'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Holidays({ v, disabled, error, onChange }: { v: GymProfileData; disabled: boolean; error?: string; onChange: (val: GymProfileData['holidays']) => void }) {
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const today = dayjs().format('YYYY-MM-DD');
  const upcoming = v.holidays.filter((h) => h.date >= today);
  const ready = Boolean(date && name.trim());
  const add = () => {
    if (!ready) return;
    onChange([...v.holidays.filter((h) => h.date !== date), { date, name: name.trim() }].sort((a, b) => a.date.localeCompare(b.date)));
    setDate('');
    setName('');
  };
  return (
    <div>
      {!disabled && (
        <div className="grid grid-cols-1 sm:grid-cols-[12rem_minmax(0,1fr)_auto] gap-2">
          <DatePicker value={date ? dayjs(date) : null} onChange={(d) => setDate(d ? d.format('YYYY-MM-DD') : '')} disabledDate={(d) => d.isBefore(dayjs(), 'day')} format="ddd, D MMM YYYY" placeholder="Date" className="h-10 w-full" />
          <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} placeholder="Holiday name, e.g. Pongal" aria-label="Holiday name" className={inputCls()} />
          <button type="button" onClick={add} disabled={!ready} className="h-10 px-5 rounded-xl bg-primary text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-gyment-text/[0.08] disabled:text-gyment-muted disabled:cursor-not-allowed transition-colors">
            <Plus className="w-4 h-4" /> Add holiday
          </button>
        </div>
      )}
      {upcoming.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-gyment-text/15 px-4 py-5 text-center text-[13px] text-gyment-muted">No upcoming holidays. Add one above — members will see it in their app.</div>
      ) : (
        <ul className="m-0 mt-3 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-2">
          {upcoming.map((h) => (
            <li key={h.date} className="flex items-center gap-3 rounded-xl border border-gyment-text/[0.08] bg-white/60 dark:bg-white/[0.03] p-2 pr-1.5">
              <span className="w-11 h-11 shrink-0 rounded-lg bg-red-500/[0.08] text-red-600 flex flex-col items-center justify-center leading-none">
                <span className="text-[15px] font-bold">{dayjs(h.date).format('D')}</span>
                <span className="mt-0.5 text-[10px] font-semibold uppercase">{dayjs(h.date).format('MMM')}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold text-gyment-text truncate">{h.name}</span>
                <span className="block text-[12px] text-gyment-muted">{dayjs(h.date).format('dddd')}{((n) => (n === 0 ? ' · today' : n === 1 ? ' · tomorrow' : n <= 7 ? ` · in ${n} days` : ''))(dayjs(h.date).diff(dayjs(today), 'day'))}</span>
              </span>
              {!disabled && (
                <button type="button" aria-label={`Remove ${h.name}`} onClick={() => onChange(v.holidays.filter((x) => x.date !== h.date))} className="w-8 h-8 rounded-full text-gyment-muted hover:text-red-600 hover:bg-red-500/10 flex items-center justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="m-0 mt-2 text-[12.5px] text-danger">{error}</p>}
    </div>
  );
}

/* ───────── Branding (Pro) ───────── */

export function BrandingSection({ canEdit }: { canEdit: boolean }) {
  const { message } = App.useApp();
  const { hasFeature, openCompareModal } = useGymAdmin();
  const allowed = hasFeature('custom_branding');
  const api = useApi(() => gymSettingsApi.branding(), []);
  const f = useForm<BrandingData>(api.data);
  if (!allowed) {
    return (
      <div className="g-card px-5 py-4 flex flex-wrap items-center gap-3">
        <span className="w-9 h-9 rounded-xl bg-gyment-text/[0.05] text-gyment-muted flex items-center justify-center"><Lock className="w-4 h-4" /></span>
        <div className="flex-1 min-w-0">
          <div className="text-[14px] font-semibold text-gyment-text">Logo & colour</div>
          <div className="text-[12.5px] text-gyment-muted">Put your gym’s logo on receipts and the member app. Comes with the Pro plan.</div>
        </div>
        <button type="button" onClick={openCompareModal} className="h-9 px-4 rounded-xl border border-gyment-text/10 text-[13px] font-semibold cursor-pointer hover:bg-gyment-text/[0.03]">See plans</button>
      </div>
    );
  }
  const v = f.form;
  if (!v) return <SettingsSkeleton fields={2} />;
  const pick = (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return f.setErrors({ logo: 'Use a PNG, JPG or WebP image.' });
    if (file.size > 200_000) return f.setErrors({ logo: 'Use an image under 200 KB.' });
    const r = new FileReader();
    r.onload = () => f.set('logo', String(r.result));
    r.readAsDataURL(file);
  };
  return (
    <Section title="Logo & colour" hint="Used on receipts and in the member app." dirty={f.dirty} saving={f.saving} onReset={f.reset} readOnly={canEdit ? undefined : 'Only the gym owner can change branding.'} onSave={() => f.save(gymSettingsApi.saveBranding, message.success)}>
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-4">
          <span className="w-20 h-20 rounded-2xl border border-gyment-text/[0.08] bg-white flex items-center justify-center overflow-hidden">
            {v.logo ? <img src={v.logo} alt="Gym logo" className="w-full h-full object-contain" /> : <ImagePlus className="w-6 h-6 text-gyment-muted" />}
          </span>
          {canEdit && (
            <div className="flex flex-col gap-1.5">
              <label className="h-9 px-4 rounded-xl border border-gyment-text/10 text-[13px] font-semibold inline-flex items-center cursor-pointer hover:bg-gyment-text/[0.03]">
                {v.logo ? 'Change logo' : 'Upload logo'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              {v.logo && <button type="button" onClick={() => f.set('logo', null)} className="text-[12.5px] text-danger inline-flex items-center gap-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /> Remove</button>}
            </div>
          )}
        </div>
        <Field id="br-accent" label="Accent colour">
          <div className="flex items-center gap-2">
            <input id="br-accent" type="color" disabled={!canEdit} value={v.accent} onChange={(e) => f.set('accent', e.target.value)} className="w-10 h-10 rounded-lg border border-gyment-text/10 cursor-pointer" />
            <span className="text-[13px] tabular-nums text-gyment-muted">{v.accent}</span>
          </div>
        </Field>
      </div>
      {f.errors.logo && <p className="m-0 mt-3 text-[12px] text-danger">{f.errors.logo}</p>}
    </Section>
  );
}

/* ───────── My account ───────── */

export function AccountSection() {
  const { message } = App.useApp();
  const api = useApi(() => gymSettingsApi.account(), []);
  const f = useForm<AccountData>(api.data);
  const v = f.form;
  if (!v) return <SettingsSkeleton fields={3} />;
  return (
    <Section
      title="My account"
      hint="Your own login details."
      dirty={f.dirty}
      saving={f.saving}
      onReset={f.reset}
      onSave={() =>
        f.save(async (d) => {
          const r = await gymSettingsApi.saveAccount(d);
          if (r.status) {
            const u = tokenStorage.getUser();
            if (u) tokenStorage.setUser({ ...u, name: d.name, email: d.email });
          }
          return { ...r, data: r.data ? { ...d, ...r.data } : d };
        }, message.success)
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-4">
        <Field id="ac-name" label="Your name" error={f.errors.name}><input id="ac-name" value={v.name} onChange={(e) => f.set('name', e.target.value)} className={inputCls(f.errors.name)} /></Field>
        <Field id="ac-email" label="Login email" error={f.errors.email}><input id="ac-email" type="email" value={v.email} onChange={(e) => f.set('email', e.target.value)} className={inputCls(f.errors.email)} /></Field>
        <Field id="ac-phone" label="Mobile" error={f.errors.phone}><input id="ac-phone" inputMode="tel" value={v.phone} onChange={(e) => f.set('phone', e.target.value)} className={inputCls(f.errors.phone)} /></Field>
      </div>
      {f.errors._ && <p className="m-0 mt-4 text-[12.5px] text-danger">{f.errors._}</p>}
    </Section>
  );
}

const strength = (p: string) => {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
};

export function PasswordSection() {
  const { message } = App.useApp();
  const empty = { currentPassword: '', newPassword: '', confirmPassword: '' };
  const [v, setV] = useState(empty);
  const [show, setShow] = useState(false);
  const [curReady, setCurReady] = useState(false);
  const [errors, setErrors] = useState<Errs>({});
  const [saving, setSaving] = useState(false);
  const { gymName } = useGymAdmin();
  const s = strength(v.newPassword);
  const dirty = !!(v.currentPassword || v.newPassword || v.confirmPassword);
  const set = (k: keyof typeof empty, x: string) => {
    setV((o) => ({ ...o, [k]: x }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const save = async () => {
    if (v.newPassword !== v.confirmPassword) return setErrors({ confirmPassword: 'The two new passwords don’t match.' });
    setSaving(true);
    try {
      const r = await gymSettingsApi.changePassword(v);
      if (r.status) {
        message.success(r.message || 'Password changed');
        setV(empty);
      }
    } catch (e) {
      const x = e as { field?: string; message?: string };
      setErrors({ [x.field || '_']: x.message || 'Could not change the password' });
    } finally {
      setSaving(false);
    }
  };
  const type = show ? 'text' : 'password';
  return (
    <Section title="Change password" hint="Use at least 8 characters with letters and numbers." dirty={dirty} saving={saving} onSave={save} onReset={() => { setV(empty); setErrors({}); }} saveLabel="Change password">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-4">
        <Field id="pw-cur" label="Current password" error={errors.currentPassword}><input id="pw-cur" name="gyment-current-pw" type={type} autoComplete="off" readOnly={!curReady} onFocus={() => setCurReady(true)} data-lpignore="true" data-1p-ignore value={v.currentPassword} onChange={(e) => set('currentPassword', e.target.value)} className={inputCls(errors.currentPassword)} /></Field>
        <Field id="pw-new" label="New password" error={errors.newPassword} hint={v.newPassword ? ['Too weak', 'Weak', 'Okay', 'Good', 'Strong'][s] : undefined}>
          <input id="pw-new" name="gyment-new-pw" type={type} autoComplete="new-password" value={v.newPassword} onChange={(e) => set('newPassword', e.target.value)} className={inputCls(errors.newPassword)} />
          {v.newPassword && (
            <div className="mt-1.5 flex gap-1">
              {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < s ? (s >= 3 ? 'bg-[#2fae68]' : 'bg-amber-400') : 'bg-gyment-text/10'}`} />)}
            </div>
          )}
        </Field>
        <Field id="pw-conf" label="Type it again" error={errors.confirmPassword}>
          <div className="relative">
            <input id="pw-conf" type={type} autoComplete="new-password" value={v.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} className={`${inputCls(errors.confirmPassword)} !pr-10`} />
            {v.confirmPassword && <span className="absolute right-3 top-1/2 -translate-y-1/2">{v.confirmPassword === v.newPassword ? <Check className="w-4 h-4 text-[#1f8954]" /> : <X className="w-4 h-4 text-danger" />}</span>}
          </div>
        </Field>
      </div>
      <button type="button" onClick={() => setShow((x) => !x)} className="mt-3 text-[12.5px] font-semibold text-gyment-muted hover:text-gyment-text inline-flex items-center gap-1.5 cursor-pointer">
        {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />} {show ? 'Hide passwords' : 'Show passwords'}
      </button>
      <p className="m-0 mt-2 text-[12.5px] text-gyment-muted">
        Forgot your current password?{' '}
        <a href={`https://wa.me/919943403099?text=${encodeURIComponent(`Hi GYMENT team, this is ${gymName || 'my gym'}. I forgot my login password. Please help me reset it.`)}`} target="_blank" rel="noreferrer" className="!text-[#1f8954] font-semibold inline-flex items-center gap-1 ml-1 hover:underline">
          <WhatsAppIcon className="w-3.5 h-3.5" /> Contact GYMENT
        </a>
      </p>
      {errors._ && <p className="m-0 mt-3 text-[12.5px] text-danger">{errors._}</p>}
    </Section>
  );
}

/* ───────── Rules ───────── */

function RuleRow({ title, hint, canEdit, children }: { title: string; hint: string; canEdit: boolean; children: React.ReactNode }) {
  return (
    <div className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 max-w-[520px]">
        <div className="text-[14px] font-semibold text-gyment-text">{title}</div>
        <div className="text-[12.5px] text-gyment-muted">{hint}</div>
      </div>
      <div className={canEdit ? '' : 'pointer-events-none opacity-60'}>{children}</div>
    </div>
  );
}

export function RulesSection({ canEdit }: { canEdit: boolean }) {
  const { message } = App.useApp();
  const api = useApi(() => gymSettingsApi.rules(), []);
  const f = useForm<GymRules>(api.data);
  const v = f.form;
  if (!v) return <SettingsSkeleton fields={4} />;
  return (
    <Section title="Rules" hint="How the app treats your members. Changes apply straight away." dirty={f.dirty} saving={f.saving} onReset={f.reset} readOnly={canEdit ? undefined : 'Only the gym owner can change rules.'} onSave={() => f.save(gymSettingsApi.saveRules, message.success)}>
      <div className="divide-y divide-gyment-text/[0.06]">
        <RuleRow canEdit={canEdit} title="Remind before plan ends" hint="Members show in “Plan ends soon” lists this many days before their plan ends.">
          <Stepper id="r-remind" value={v.reminderDays} onChange={(x) => f.set('reminderDays', x)} min={1} max={30} suffix="days before" />
        </RuleRow>
        <RuleRow canEdit={canEdit} title="Grace days after plan ends" hint="Let members check in for a few days after their plan ends. 0 = blocked on the day it ends.">
          <Stepper id="r-grace" value={v.graceDays} onChange={(x) => f.set('graceDays', x)} min={0} max={15} suffix="days" />
        </RuleRow>
        <RuleRow canEdit={canEdit} title="Block check-in when money is due" hint="If on, members with pending payment can’t check in until they pay.">
          <Toggle checked={v.blockWithDues} onChange={(x) => f.set('blockWithDues', x)} label="Block check-in when money is due" />
        </RuleRow>
        <RuleRow canEdit={canEdit} title="Mark as “Not coming” after" hint="Members who haven’t checked in for this many days appear in the “Not coming” list.">
          <Stepper id="r-away" value={v.awayDays} onChange={(x) => f.set('awayDays', x)} min={3} max={60} suffix="days" />
        </RuleRow>
      </div>
      {f.errors._ && <p className="m-0 mt-4 text-[12.5px] text-danger">{f.errors._}</p>}
    </Section>
  );
}

/* ───────── Subscription ───────── */

const STATUS: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: 'Active', cls: 'bg-primary/10 text-primary-dark' },
  TRIAL: { label: 'Trial', cls: 'bg-sky-50 text-sky-700' },
  PAST_DUE: { label: 'Payment due', cls: 'bg-red-50 text-red-600' },
  EXPIRED: { label: 'Expired', cls: 'bg-red-50 text-red-600' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-stone-100 text-stone-600' },
};
const BILL: Record<string, { label: string; cls: string }> = {
  PAID: { label: 'Paid', cls: 'bg-primary/10 text-primary-dark' },
  PARTIAL: { label: 'Part paid', cls: 'bg-amber-50 text-amber-700' },
  PENDING: { label: 'Due', cls: 'bg-red-50 text-red-600' },
  WAIVED: { label: 'Free', cls: 'bg-stone-100 text-stone-600' },
};

export function SubscriptionSection() {
  const { openCompareModal, gymName } = useGymAdmin();
  const api = useApi(() => gymSettingsApi.subscription(), []);
  const d = api.data;
  const [now] = useState(() => Date.now());
  if (api.error && !d) return <div className="g-card p-5 text-[13.5px] text-danger">{api.error.message}</div>;
  if (!d) return <SettingsSkeleton fields={4} />;
  const st = STATUS[d.status] ?? STATUS.ACTIVE;
  const daysLeft = d.renewalDate ? Math.ceil((new Date(d.renewalDate).getTime() - now) / 86_400_000) : null;
  return (
    <div className="space-y-4">
      <section className="g-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-[22px] font-semibold text-gyment-text">{d.planName} plan</h2>
              <span className={`h-6 px-2.5 rounded-full inline-flex items-center text-[12px] font-semibold ${st.cls}`}>{st.label}</span>
            </div>
            <p className="m-0 mt-1 text-[13.5px] text-gyment-muted">
              {fmtMoney(d.price)} a {d.cycle}
              {d.renewalDate && <> · renews on {fmtDate(d.renewalDate)}{daysLeft != null && daysLeft >= 0 && ` (in ${daysLeft} day${daysLeft === 1 ? '' : 's'})`}</>}
              {' · '}
              {d.analytics} analytics
            </p>
          </div>
          <div className="flex gap-2">
            <a href={`https://wa.me/919943403099?text=${encodeURIComponent(`Hi GYMENT team, this is ${gymName}. I have a question about my ${d.planName} plan.`)}`} target="_blank" rel="noreferrer" className="h-10 px-4 rounded-xl border border-gyment-text/10 text-[13px] font-semibold text-gyment-text inline-flex items-center gap-2 hover:bg-gyment-text/[0.03]">
              <WhatsAppIcon className="w-4 h-4" /> Contact GYMENT
            </a>
            <button type="button" onClick={openCompareModal} className="h-10 px-5 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13px] font-semibold cursor-pointer">Change plan</button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {d.usage.map((u) => {
            const pct = u.max ? Math.min(100, (u.used / u.max) * 100) : 0;
            const tone = !u.max ? 'bg-[#2fae68]' : pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-400' : 'bg-[#2fae68]';
            return (
              <div key={u.key} className="rounded-xl bg-gyment-text/[0.03] p-3.5">
                <div className="text-[12.5px] text-gyment-muted">{u.label}</div>
                <div className="mt-0.5 text-[17px] font-semibold tabular-nums text-gyment-text">
                  {u.used} <span className="text-[13px] font-normal text-gyment-muted">/ {u.max ?? 'Unlimited'}</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-gyment-text/[0.07] overflow-hidden">
                  <span className={`block h-full rounded-full ${tone}`} style={{ width: `${u.max ? pct : 100}%`, opacity: u.max ? 1 : 0.35 }} />
                </div>
                {u.max != null && u.used >= u.max && <div className="mt-1.5 text-[11.5px] text-danger">Limit reached</div>}
              </div>
            );
          })}
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
          {d.features.map((x) => (
            <div key={x.key} className={`flex items-center gap-2 text-[13px] ${x.on ? 'text-gyment-text' : 'text-gyment-muted'}`}>
              {x.on ? <Check className="w-4 h-4 text-[#1f8954] shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
              {x.label}
            </div>
          ))}
        </div>
      </section>

      <section className="g-card p-5 sm:p-6">
        <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Your GYMENT bills</h2>
        <p className="m-0 mt-0.5 mb-3 text-[13px] text-gyment-muted">What you pay GYMENT for the software.</p>
        {d.bills.length ? (
          <ul className="g-stagger m-0 p-0 list-none divide-y divide-gyment-text/[0.06]">
            {d.bills.map((b) => {
              const s = BILL[b.status] ?? BILL.PENDING;
              return (
                <li key={b.id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-medium text-gyment-text">{b.planName} · {b.period}</div>
                    <div className="text-[12px] text-gyment-muted">{b.invoiceNo ?? 'No invoice number'}{(b.status === 'PENDING' || b.status === 'PARTIAL') && b.dueDate ? ` · due ${fmtDate(b.dueDate)}` : ''}</div>
                  </div>
                  <span className={`h-6 px-2.5 rounded-full inline-flex items-center text-[12px] font-semibold ${s.cls}`}>{s.label}</span>
                  <span className="w-[96px] text-right text-[14px] font-semibold tabular-nums text-gyment-text">{fmtMoney(b.amount)}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 text-[13px] text-gyment-muted">No bills yet.</p>
        )}
      </section>
    </div>
  );
}
