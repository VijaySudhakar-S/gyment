'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { Check, Eye, EyeOff, Loader2, Wand2 } from 'lucide-react';
import { ModalShell, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import type { FormErrors, PasswordResetModalProps } from '@/types/teamUi';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
function generate() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  let s = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
  if (!/\d/.test(s)) s = s.slice(0, 9) + '7';
  if (!/[A-Za-z]/.test(s)) s = 'k' + s.slice(1);
  return s;
}

/** Set a new password for a staff member / trainer. */
export function PasswordResetModal({ open, personName, onClose, onSubmit }: PasswordResetModalProps) {
  const { message } = App.useApp();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FormErrors<'password' | 'confirmPassword'>>({});
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPw('');
      setConfirm('');
      setShow(false);
      setErrors({});
    }
  }

  const rules = [
    { ok: pw.length >= 8, text: '8+ characters' },
    { ok: /[A-Za-z]/.test(pw) && /\d/.test(pw), text: 'Letters and numbers' },
    { ok: !!pw && pw === confirm, text: 'Both match' },
  ];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rules[0].ok || !rules[1].ok) return setErrors({ password: 'Use at least 8 characters with letters and numbers.' });
    if (!rules[2].ok) return setErrors({ confirmPassword: 'The two passwords don’t match.' });
    try {
      setBusy(true);
      await onSubmit(pw, confirm);
      message.success(`Password changed. Share it with ${personName} privately.`);
      onClose();
    } catch (err) {
      const x = err as { field?: string; message?: string };
      if (x.field === 'password' || x.field === 'confirmPassword') setErrors({ [x.field]: x.message });
      else message.error(x.message || 'Could not change the password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onClose}
      title="Set a new password"
      subtitle={`For ${personName}. They’ll use it the next time they sign in.`}
      width={460}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="pw-reset-form" className={modalPrimaryBtn} disabled={busy}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save password
          </button>
        </div>
      }
    >
      <form id="pw-reset-form" onSubmit={submit} noValidate className="space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="pr-pw" className={modalLabel}>
              New password
            </label>
            <button
              type="button"
              onClick={() => {
                const g = generate();
                setPw(g);
                setConfirm(g);
                setShow(true);
                setErrors({});
              }}
              className="mb-1 inline-flex items-center gap-1 text-[12px] font-semibold text-primary-dark dark:text-primary cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" /> Generate
            </button>
          </div>
          <div className="relative">
            <input id="pr-pw" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={`${modalField} pr-11 ${errors.password ? modalFieldError : ''}`} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text cursor-pointer">
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {errors.password && <p className="m-0 mt-1.5 text-[12px] text-danger">{errors.password}</p>}
        </div>
        <div>
          <label htmlFor="pr-confirm" className={modalLabel}>
            Confirm password
          </label>
          <input id="pr-confirm" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={`${modalField} ${errors.confirmPassword ? modalFieldError : ''}`} />
          {errors.confirmPassword && <p className="m-0 mt-1.5 text-[12px] text-danger">{errors.confirmPassword}</p>}
        </div>
        <ul className="m-0 p-0 list-none flex flex-wrap gap-x-4 gap-y-1">
          {rules.map((r) => (
            <li key={r.text} className={`inline-flex items-center gap-1.5 text-[12px] ${r.ok ? 'text-primary-dark dark:text-primary' : 'text-gyment-muted'}`}>
              <span className={`w-4 h-4 rounded-full flex items-center justify-center ${r.ok ? 'bg-primary text-white' : 'border border-gyment-muted/40'}`}>{r.ok && <Check className="w-3 h-3" />}</span>
              {r.text}
            </li>
          ))}
        </ul>
      </form>
    </ModalShell>
  );
}
