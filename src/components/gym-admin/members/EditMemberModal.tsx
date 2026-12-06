'use client';

import React, { useState } from 'react';
import { App, Select } from 'antd';
import { Loader2 } from 'lucide-react';
import { ModalShell, Segmented, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { DateField } from '@/components/shared/DateField';
import { GENDER_OPTIONS } from '@/constants/members';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { todayIST } from '@/lib/formatters';
import type { GenderKey, MemberEditable } from '@/types/memberships';
import type { FormErrors } from '@/types/listUi';
import type { EditMemberModalProps } from '@/types/membershipsUi';

type Field = 'name' | 'phone' | 'email' | 'dateOfBirth' | 'emergencyPhone' | 'trainerId';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneOk = (v: string) => /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''));
const toGender = (g: MemberEditable['gender']): GenderKey => (String(g ?? '').toUpperCase() === 'FEMALE' ? 'FEMALE' : String(g ?? '').toUpperCase() === 'OTHER' ? 'OTHER' : 'MALE');

const fromMember = (m: MemberEditable | null) => ({
  name: m?.name ?? '',
  phone: m?.phone ?? '',
  email: m?.email ?? '',
  gender: toGender(m?.gender),
  dateOfBirth: (m?.dateOfBirth ?? '').slice(0, 10),
  address: m?.address ?? '',
  emergencyName: m?.emergencyName ?? '',
  emergencyPhone: m?.emergencyPhone ?? '',
  notes: m?.notes ?? '',
  trainerId: m?.trainerId ? String(m.trainerId) : '',
});

/** Edit a member's profile. Plans and payments are changed from the member page (Renew / Settle). */
export function EditMemberModal({ open, member, trainers, canAssignTrainer = true, onClose, onSaved }: EditMemberModalProps) {
  const { message } = App.useApp();
  const [f, setF] = useState(() => fromMember(member));
  const [errors, setErrors] = useState<FormErrors<Field>>({});
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setF(fromMember(member));
      setErrors({});
    }
  }

  const set = <K extends keyof ReturnType<typeof fromMember>>(k: K, v: ReturnType<typeof fromMember>[K]) => {
    setF((s) => ({ ...s, [k]: v }));
    if (errors[k as Field]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!member) return;
    const e: FormErrors<Field> = {};
    if (f.name.trim().length < 2) e.name = 'Enter the member’s name.';
    if (!phoneOk(f.phone)) e.phone = 'Enter a valid 10-digit mobile number.';
    if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email or leave it empty.';
    if (f.emergencyPhone.trim() && !phoneOk(f.emergencyPhone)) e.emergencyPhone = 'Enter a valid number.';
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      setBusy(true);
      const r = await membersApi.updateMember(member.id, {
        name: f.name.trim(),
        phone: f.phone.trim(),
        email: f.email.trim() || null,
        gender: f.gender,
        dateOfBirth: f.dateOfBirth || null,
        address: f.address.trim() || null,
        emergencyName: f.emergencyName.trim() || null,
        emergencyPhone: f.emergencyPhone.trim() || null,
        notes: f.notes.trim() || null,
        ...(canAssignTrainer ? { trainerId: f.trainerId || null } : {}),
      });
      if (r.status) {
        message.success(r.message || 'Saved');
        onSaved();
        onClose();
      }
    } catch (err) {
      const x = err as { field?: Field | null; message?: string };
      if (x.field) setErrors({ [x.field]: x.message });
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
      title={`Edit ${member?.name ?? 'member'}`}
      subtitle="Contact and personal details. To change the plan, use Renew on the member page."
      width={720}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="edit-member-form" className={modalPrimaryBtn} disabled={busy}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save changes
          </button>
        </div>
      }
    >
      <form id="edit-member-form" onSubmit={submit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3.5">
        <div>
          <label htmlFor="em-name" className={modalLabel}>
            Full name
          </label>
          <input id="em-name" value={f.name} onChange={(e) => set('name', e.target.value)} className={cls('name')} />
          {err('name')}
        </div>
        <div>
          <label htmlFor="em-phone" className={modalLabel}>
            Mobile
          </label>
          <input id="em-phone" type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} className={cls('phone')} />
          {err('phone')}
        </div>
        <div>
          <span className={modalLabel}>Gender</span>
          <Segmented<GenderKey> id="em-gender" value={f.gender} onChange={(v) => set('gender', v)} options={GENDER_OPTIONS} />
        </div>
        <div>
          <label htmlFor="em-dob" className={modalLabel}>
            Date of birth
          </label>
          <DateField id="em-dob" value={f.dateOfBirth} onChange={(v) => set('dateOfBirth', v)} max={todayIST()} error={!!errors.dateOfBirth} />
          {err('dateOfBirth')}
        </div>
        <div>
          <label htmlFor="em-email" className={modalLabel}>
            Email
          </label>
          <input id="em-email" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} className={cls('email')} />
          {err('email')}
        </div>
        <div>
          <label htmlFor="em-address" className={modalLabel}>
            Address
          </label>
          <input id="em-address" value={f.address} onChange={(e) => set('address', e.target.value)} className={modalField} />
        </div>
        <div>
          <label htmlFor="em-ename" className={modalLabel}>
            Emergency contact
          </label>
          <input id="em-ename" value={f.emergencyName} onChange={(e) => set('emergencyName', e.target.value)} className={modalField} />
        </div>
        <div>
          <label htmlFor="em-ephone" className={modalLabel}>
            Emergency mobile
          </label>
          <input id="em-ephone" type="tel" value={f.emergencyPhone} onChange={(e) => set('emergencyPhone', e.target.value)} className={cls('emergencyPhone')} />
          {err('emergencyPhone')}
        </div>
        {canAssignTrainer && (
          <div>
            <label htmlFor="em-trainer" className={modalLabel}>
              Trainer
            </label>
            <Select
              id="em-trainer"
              value={f.trainerId || undefined}
              onChange={(v) => set('trainerId', v ?? '')}
              allowClear
              placeholder="Not assigned"
              className="w-full gyment-select"
              style={{ height: 40 }}
              options={trainers.map((t) => ({ value: t.id, label: t.status === 'ON_LEAVE' ? `${t.name} (on leave)` : t.name }))}
            />
            {err('trainerId')}
          </div>
        )}
        <div className={canAssignTrainer ? '' : 'sm:col-span-2'}>
          <label htmlFor="em-notes" className={modalLabel}>
            Notes
          </label>
          <input id="em-notes" value={f.notes} onChange={(e) => set('notes', e.target.value)} className={modalField} placeholder="e.g. Prefers morning slot" />
        </div>
      </form>
    </ModalShell>
  );
}
