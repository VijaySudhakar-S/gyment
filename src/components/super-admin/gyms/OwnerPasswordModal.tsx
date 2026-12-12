'use client';

import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { waTo } from '@/lib/share/workoutMessages';

import React, { useEffect, useState } from 'react';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Eye, EyeOff, KeyRound, Loader2, TriangleAlert } from 'lucide-react';
import { gymsApi, type OwnerLogin } from '@/lib/api/superadmin/gyms.api';
import { ModalShell, Segmented, modalField, modalFieldError, modalLabel, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import type { OwnerPasswordMode } from '@/types/superAdminUi';


const problem = (pw: string) =>
  pw.length < 8 ? 'At least 8 characters' : !/[A-Za-z]/.test(pw) || !/\d/.test(pw) ? 'Use letters and numbers' : null;

/** Reset the gym owner's login password — generated (shown once) or set by the Super Admin. */
export function OwnerPasswordModal({ gymId, gymName, open, onClose }: { gymId: string; gymName: string; open: boolean; onClose: () => void }) {
  const { message } = App.useApp();
  const [owner, setOwner] = useState<OwnerLogin | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<OwnerPasswordMode>('generate');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ pw?: string; confirm?: string }>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ password: string | null } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setMode('generate');
      setPw('');
      setConfirm('');
      setShow(false);
      setErrors({});
      setDone(null);
    }
  }

  useEffect(() => {
    if (open) {
      setLoading(true);
      gymsApi
        .getOwnerLogin(gymId)
        .then((r) => r.status && r.data && setOwner(r.data))
        .catch((e) => message.error(e?.message || 'Could not load the owner login'))
        .finally(() => setLoading(false));
    }
  }, [open, gymId, message]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'set') {
      const p = problem(pw);
      const errs = { pw: p ?? undefined, confirm: !p && pw !== confirm ? 'Passwords don’t match' : undefined };
      setErrors(errs);
      if (errs.pw || errs.confirm) return;
    }
    try {
      setSaving(true);
      const r = await gymsApi.resetOwnerPassword(gymId, mode === 'set' ? { mode: 'set', password: pw } : { mode: 'generate' });
      if (r.status && r.data) setDone({ password: r.data.password });
    } catch (err: any) {
      const msg: string = err?.message || 'Could not update the password';
      if (mode === 'set' && /character|letters/i.test(msg)) setErrors({ pw: msg });
      else message.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const copy = async (v: string, k: string) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopied(k);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      message.info(v);
    }
  };

  const shared = (owner?.gyms.length ?? 0) > 1;
  const loginUrl = typeof window !== 'undefined' ? `${window.location.origin}/login` : '/login';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={480}
      title={done ? 'Password updated' : 'Reset owner password'}
      subtitle={owner ? `${owner.name} · ${owner.email}` : gymName}
      footer={
        done ? (
          <button type="button" onClick={onClose} className={modalPrimaryBtn}>Done</button>
        ) : (
          <>
            <button type="button" onClick={onClose} className={modalCancelBtn} disabled={saving}>Cancel</button>
            <button type="submit" form="owner-pw-form" className={modalPrimaryBtn} disabled={saving || loading || !owner}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              {saving ? 'Updating…' : mode === 'generate' ? 'Generate new password' : 'Set password'}
            </button>
          </>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3.5">
            <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] divide-y divide-primary/10">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[12px] text-gyment-muted">Login email</div>
                  <div className="text-[14px] font-semibold text-gyment-text truncate">{owner?.email}</div>
                </div>
                <button type="button" onClick={() => copy(owner?.email ?? '', 'email')} aria-label="Copy email" className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-primary-dark hover:bg-primary/10 cursor-pointer">
                  {copied === 'email' ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              {done.password ? (
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12px] text-gyment-muted">New password · shown only once</div>
                    <div className="text-[16px] font-semibold text-gyment-text font-mono tracking-wide">{done.password}</div>
                  </div>
                  <button type="button" onClick={() => copy(done.password!, 'pw')} aria-label="Copy password" className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-primary-dark hover:bg-primary/10 cursor-pointer">
                    {copied === 'pw' ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              ) : (
                <div className="px-4 py-3 text-[13px] text-gyment-text">The password you entered is now active.</div>
              )}
            </div>
            {done.password && (
              <button
                type="button"
                onClick={() => copy(`GYMENT login\nEmail: ${owner?.email}\nPassword: ${done.password}\n${loginUrl}`, 'all')}
                className="w-full h-10 rounded-full border border-primary/25 text-[13px] font-semibold text-primary-dark dark:text-primary inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-primary/5"
              >
                {copied === 'all' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Copy login details to share
              </button>
            )}
            {done.password && owner?.phone && (
              <a
                href={waTo(owner.phone, `Hi ${owner.name.split(' ')[0]}, your GYMENT login has been reset.\nEmail: ${owner.email}\nPassword: ${done.password}\n${loginUrl}\nPlease change it after you log in (Settings → Account).`)}
                target="_blank"
                rel="noreferrer"
                className="w-full h-10 rounded-full bg-[#25D366] hover:bg-[#1ebe5b] text-[13px] font-semibold !text-white inline-flex items-center justify-center gap-2"
              >
                <WhatsAppIcon className="w-4 h-4" color="#ffffff" /> Send to {owner.name.split(' ')[0]} on WhatsApp
              </a>
            )}
            <p className="m-0 text-[12px] text-gyment-muted">Share it privately (not in a group chat). The old password no longer works for new sign-ins.</p>
          </motion.div>
        ) : (
          <motion.form key="form" id="owner-pw-form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4" noValidate>
            {loading && !owner ? (
              <div className="flex items-center gap-2 text-[13px] text-gyment-muted"><Loader2 className="w-4 h-4 animate-spin" /> Loading owner login…</div>
            ) : (
              shared && (
                <div className="flex gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-500/20 bg-amber-50/80 dark:bg-amber-500/10 px-3.5 py-2.5 text-[12.5px] text-amber-900 dark:text-amber-200">
                  <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    This login is shared by <b>{owner!.gyms.length} gyms</b> ({owner!.gyms.slice(0, 3).join(', ')}
                    {owner!.gyms.length > 3 ? '…' : ''}). The new password applies to all of them.
                  </span>
                </div>
              )
            )}

            <Segmented<OwnerPasswordMode>
              id="owner-pw-mode"
              value={mode}
              onChange={(m) => {
                setMode(m);
                setErrors({});
              }}
              options={[
                { value: 'generate', label: 'Generate one' },
                { value: 'set', label: 'Set my own' },
              ]}
            />

            {mode === 'generate' ? (
              <p className="m-0 text-[13px] text-gyment-text leading-relaxed">
                A strong 10-character password is created and shown to you once, ready to copy and share with the owner.
              </p>
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="opw-new" className={modalLabel}>New password</label>
                  <div className="relative">
                    <input
                      id="opw-new"
                      type={show ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={pw}
                      maxLength={72}
                      onChange={(e) => {
                        setPw(e.target.value);
                        setErrors({});
                      }}
                      className={`${modalField} pr-10 ${errors.pw ? modalFieldError : ''}`}
                      placeholder="At least 8 characters, letters and numbers"
                    />
                    <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text cursor-pointer">
                      {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.pw && <p className="m-0 mt-1 text-[12px] text-danger">{errors.pw}</p>}
                </div>
                <div>
                  <label htmlFor="opw-confirm" className={modalLabel}>Confirm password</label>
                  <input
                    id="opw-confirm"
                    type={show ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirm}
                    maxLength={72}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      setErrors((x) => ({ ...x, confirm: undefined }));
                    }}
                    className={`${modalField} ${errors.confirm ? modalFieldError : ''}`}
                  />
                  {errors.confirm && <p className="m-0 mt-1 text-[12px] text-danger">{errors.confirm}</p>}
                </div>
              </div>
            )}
          </motion.form>
        )}
      </AnimatePresence>
    </ModalShell>
  );
}
