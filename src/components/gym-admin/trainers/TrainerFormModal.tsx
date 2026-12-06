'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { ModalShell, Segmented, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { AccountNotice } from '@/components/gym-admin/team/AccountNotice';
import { useAccountCheck } from '@/hooks/useAccountCheck';
import { useGymAdmin } from '@/context/GymAdminContext';
import { trainersApi } from '@/lib/api/gymadmin/trainers.api';
import { SPECIALIZATIONS, TRAINER_STATUS_META } from '@/constants/team';
import type { TrainerStatusKey } from '@/types/team';
import type { FormErrors, TrainerFormModalProps } from '@/types/teamUi';

type Field = 'name' | 'phone' | 'email' | 'specialization' | 'bio' | 'status' | 'password' | 'confirmPassword';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneOk = (v: string) => /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''));
const empty = { name: '', phone: '', email: '', specialization: '', bio: '', status: 'ACTIVE' as TrainerStatusKey, password: '', confirmPassword: '' };

/** Add a trainer (with a login) or edit one. */
export function TrainerFormModal({ open, trainer, onClose, onSaved }: TrainerFormModalProps) {
  const { message } = App.useApp();
  const { openCompareModal } = useGymAdmin();
  const isEdit = !!trainer;
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState<FormErrors<Field>>({});
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setErrors({});
      setShowPw(false);
      setF(
        trainer
          ? { ...empty, name: trainer.name, phone: trainer.phone, email: trainer.email ?? '', specialization: trainer.specialization ?? '', bio: trainer.bio ?? '', status: trainer.status }
          : empty,
      );
    }
  }

  const { checking, account } = useAccountCheck(f.email, f.phone, open && !isEdit);
  const linking = !isEdit && !!account?.exists && !account.inThisGym;
  const blocked = !isEdit && !!account?.inThisGym;

  const set = (k: Field, v: string) => {
    setF((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = () => {
    const e: FormErrors<Field> = {};
    if (f.name.trim().length < 2) e.name = 'Enter a name.';
    if (!phoneOk(f.phone)) e.phone = 'Enter a valid 10-digit mobile number.';
    if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email or leave it empty.';
    if (!isEdit && !linking) {
      if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Use at least 8 characters with letters and numbers.';
      else if (f.password !== f.confirmPassword) e.confirmPassword = 'The two passwords don’t match.';
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (blocked || !validate()) return;
    const common = { name: f.name.trim(), phone: f.phone.trim(), specialization: f.specialization.trim() || undefined, bio: f.bio.trim() || undefined };
    try {
      setBusy(true);
      const r = isEdit
        ? await trainersApi.updateTrainer(trainer!.id, { ...common, email: f.email.trim() || null, specialization: f.specialization.trim() || null, bio: f.bio.trim() || null, status: f.status })
        : await trainersApi.createTrainer({ ...common, email: f.email.trim() || undefined, ...(linking ? {} : { password: f.password, confirmPassword: f.confirmPassword }) });
      if (r.status && r.data) {
        message.success(r.message || 'Saved');
        onSaved(r.data);
        onClose();
      }
    } catch (err) {
      const x = err as { field?: Field | null; code?: string; message?: string };
      if (x.code === 'PLAN_LIMIT_REACHED') {
        message.warning(x.message);
        openCompareModal();
      } else if (x.field && x.field in empty) setErrors({ [x.field]: x.message });
      else message.error(x.message || 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  const err = (k: Field) => errors[k] && <p className="m-0 mt-1.5 text-[12px] text-danger">{errors[k]}</p>;
  const cls = (k: Field) => `${modalField} ${errors[k] ? modalFieldError : ''}`;

  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={isEdit ? `Edit ${trainer!.name}` : 'Add trainer'}
      subtitle={isEdit ? 'Update their details or availability.' : 'Trainers get their own login to see assigned members and workouts.'}
      width={580}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="trainer-form" className={modalPrimaryBtn} disabled={busy || blocked}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEdit ? 'Save changes' : linking ? 'Add trainer' : 'Create trainer'}
          </button>
        </div>
      }
    >
      <form id="trainer-form" onSubmit={submit} noValidate className="space-y-4">
        {isEdit && (
          <div>
            <span className={modalLabel}>Status</span>
            <Segmented<TrainerStatusKey>
              id="trainer-status"
              value={f.status}
              onChange={(v) => set('status', v)}
              options={(['ACTIVE', 'ON_LEAVE', 'INACTIVE'] as const).map((s) => ({ value: s, label: TRAINER_STATUS_META[s].label }))}
            />
            <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">{TRAINER_STATUS_META[f.status].hint}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="tf-name" className={modalLabel}>
              Full name
            </label>
            <input id="tf-name" value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" className={cls('name')} placeholder="Arjun Kumar" />
            {err('name')}
          </div>
          <div>
            <label htmlFor="tf-phone" className={modalLabel}>
              Mobile <span className="text-gyment-muted font-normal">(sign-in)</span>
            </label>
            <input id="tf-phone" type="tel" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} className={cls('phone')} placeholder="98765 43210" />
            {err('phone')}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tf-email" className={modalLabel}>
              Email <span className="text-gyment-muted font-normal">(optional)</span>
            </label>
            <input id="tf-email" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="off" className={cls('email')} placeholder="arjun@example.com" />
            {err('email')}
          </div>
        </div>

        {!isEdit && <AccountNotice checking={checking} account={account} />}

        <div>
          <label htmlFor="tf-spec" className={modalLabel}>
            Specialization <span className="text-gyment-muted font-normal">(optional)</span>
          </label>
          <input id="tf-spec" value={f.specialization} onChange={(e) => set('specialization', e.target.value)} className={cls('specialization')} placeholder="Strength, Yoga…" maxLength={60} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SPECIALIZATIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => set('specialization', s)}
                className={`h-7 px-3 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${f.specialization === s ? 'bg-primary text-white border-primary' : 'border-primary/20 text-gyment-text hover:border-primary/50'}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="tf-bio" className={modalLabel}>
            Short bio <span className="text-gyment-muted font-normal">(optional)</span>
          </label>
          <textarea id="tf-bio" rows={2} maxLength={500} value={f.bio} onChange={(e) => set('bio', e.target.value)} className={`${cls('bio')} h-auto! py-2.5 resize-none`} placeholder="Certifications, experience…" />
        </div>

        {!isEdit && !linking && !blocked && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tf-pw" className={modalLabel}>
                Password
              </label>
              <div className="relative">
                <input id="tf-pw" type={showPw ? 'text' : 'password'} autoComplete="new-password" value={f.password} onChange={(e) => set('password', e.target.value)} className={`${cls('password')} pr-11`} />
                <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text cursor-pointer">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password ? err('password') : <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">8+ characters, letters and numbers.</p>}
            </div>
            <div>
              <label htmlFor="tf-confirm" className={modalLabel}>
                Confirm password
              </label>
              <input id="tf-confirm" type={showPw ? 'text' : 'password'} autoComplete="new-password" value={f.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} className={cls('confirmPassword')} />
              {err('confirmPassword')}
            </div>
          </div>
        )}
      </form>
    </ModalShell>
  );
}
