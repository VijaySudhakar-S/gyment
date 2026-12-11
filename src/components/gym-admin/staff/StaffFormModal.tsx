'use client';

import React, { useState } from 'react';
import { App, Tooltip } from 'antd';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { ModalShell, Segmented, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { AccountNotice } from '@/components/gym-admin/team/AccountNotice';
import { useAccountCheck } from '@/hooks/useAccountCheck';
import { useGymAdmin } from '@/context/GymAdminContext';
import { staffApi } from '@/lib/api/gymadmin/staff.api';
import { STAFF_ROLE_META } from '@/constants/team';
import type { StaffRoleKey } from '@/types/team';
import type { FormErrors, StaffFormModalProps } from '@/types/teamUi';

type Field = 'name' | 'email' | 'phone' | 'designation' | 'role' | 'password' | 'confirmPassword';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneOk = (v: string) => /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''));
const empty = { name: '', email: '', phone: '', designation: '', role: 'RECEPTIONIST' as StaffRoleKey, password: '', confirmPassword: '' };

/** Add a staff login, or edit one (member != null). */
export function StaffFormModal({ open, member, onClose, onSaved, defaultRole = 'RECEPTIONIST' }: StaffFormModalProps) {
  const { message } = App.useApp();
  const { openCompareModal } = useGymAdmin();
  const isEdit = !!member;
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState<FormErrors<Field>>({});
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);

  // reset the form each time it opens (render-time, no effect)
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setErrors({});
      setShowPw(false);
      setF(member ? { ...empty, name: member.name, email: member.email, phone: member.phone, designation: member.designation ?? '', role: member.role } : { ...empty, role: defaultRole });
    }
  }

  const { checking, account } = useAccountCheck(f.email, f.phone, open && !isEdit);
  const linking = !isEdit && !!account?.exists && !account.inThisGym;
  const blocked = !isEdit && !!account?.inThisGym;
  const lockRole = !!member && (member.isYou || member.isOwner);
  const lockReason = member?.isOwner ? 'The owner is always an admin.' : 'You can’t change your own role.';

  const set = (k: Field, v: string) => {
    setF((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = () => {
    const e: FormErrors<Field> = {};
    if (f.name.trim().length < 2) e.name = 'Enter a name.';
    if (!isEdit && !EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email.';
    if (!phoneOk(f.phone)) e.phone = 'Enter a valid 10-digit mobile number.';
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
    try {
      setBusy(true);
      const r = isEdit
        ? await staffApi.updateStaff(member!.id, {
            name: f.name.trim(),
            phone: f.phone.trim(),
            designation: f.designation.trim() || null,
            ...(lockRole ? {} : { role: f.role }),
          })
        : await staffApi.createStaff({
            name: f.name.trim(),
            email: f.email.trim(),
            phone: f.phone.trim(),
            role: f.role,
            designation: f.designation.trim() || undefined,
            ...(linking ? {} : { password: f.password, confirmPassword: f.confirmPassword }),
          });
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
      title={isEdit ? `Edit ${member!.name}` : 'Add staff'}
      subtitle={isEdit ? 'Change their details, role or job title.' : 'Give someone a login to your gym portal.'}
      width={560}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="staff-form" className={modalPrimaryBtn} disabled={busy || blocked}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEdit ? 'Save changes' : linking ? 'Add to team' : 'Create login'}
          </button>
        </div>
      }
    >
      <form id="staff-form" onSubmit={submit} noValidate className="space-y-4">
        <div>
          <span className={modalLabel}>Role</span>
          <Tooltip title={lockRole ? lockReason : undefined}>
            <div>
              <Segmented<StaffRoleKey>
                id="staff-role"
                value={f.role}
                onChange={(v) => set('role', v)}
                disabled={lockRole}
                options={[
                  { value: 'RECEPTIONIST', label: STAFF_ROLE_META.RECEPTIONIST.label },
                  { value: 'GYM_ADMIN', label: STAFF_ROLE_META.GYM_ADMIN.label },
                ]}
              />
            </div>
          </Tooltip>
          <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">{STAFF_ROLE_META[f.role].hint}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="sf-name" className={modalLabel}>
              Full name
            </label>
            <input id="sf-name" value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" className={cls('name')} placeholder="Priya Sharma" />
            {err('name')}
          </div>
          <div>
            <label htmlFor="sf-designation" className={modalLabel}>
              Job title <span className="text-gyment-muted font-normal">(optional)</span>
            </label>
            <input id="sf-designation" value={f.designation} onChange={(e) => set('designation', e.target.value)} className={cls('designation')} placeholder="Manager, Receptionist…" maxLength={60} />
          </div>
          <div>
            <label htmlFor="sf-email" className={modalLabel}>
              Email {isEdit && <span className="text-gyment-muted font-normal">(sign-in, can’t change)</span>}
            </label>
            <input id="sf-email" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} disabled={isEdit} autoComplete="off" className={`${cls('email')} disabled:opacity-60`} placeholder="priya@example.com" />
            {err('email')}
          </div>
          <div>
            <label htmlFor="sf-phone" className={modalLabel}>
              Mobile
            </label>
            <input id="sf-phone" type="tel" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} className={cls('phone')} placeholder="98765 43210" />
            {err('phone')}
          </div>
        </div>

        {!isEdit && <AccountNotice checking={checking} account={account} />}

        {!isEdit && !linking && !blocked && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sf-pw" className={modalLabel}>
                Password
              </label>
              <div className="relative">
                <input id="sf-pw" type={showPw ? 'text' : 'password'} autoComplete="new-password" value={f.password} onChange={(e) => set('password', e.target.value)} className={`${cls('password')} pr-11`} />
                <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text cursor-pointer">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password ? err('password') : <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">8+ characters, letters and numbers.</p>}
            </div>
            <div>
              <label htmlFor="sf-confirm" className={modalLabel}>
                Confirm password
              </label>
              <input id="sf-confirm" type={showPw ? 'text' : 'password'} autoComplete="new-password" value={f.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} className={cls('confirmPassword')} />
              {err('confirmPassword')}
            </div>
          </div>
        )}
      </form>
    </ModalShell>
  );
}
