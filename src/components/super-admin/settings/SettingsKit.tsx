'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { modalField, modalFieldError, modalPrimaryBtn, modalCancelBtn } from '@/components/shared/ModalShell';

export const UPI_RE = /^[\w.\-]{2,}@[a-zA-Z]{2,}$/;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const PHONE_OK = (v: string) => /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''));

export const errOf = (e: any): { field: string | null; message: string } => ({ field: e?.field ?? null, message: e?.message || 'Something went wrong' });

export function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block mb-1.5 text-[13px] font-medium text-gyment-text">
        {label}
      </label>
      {children}
      {error ? <p className="m-0 mt-1.5 text-[12px] text-danger">{error}</p> : hint ? <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">{hint}</p> : null}
    </div>
  );
}

export function Panel({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="g-card p-0 overflow-hidden">
      <div className="px-5 sm:px-6 pt-5 sm:pt-6">
        <h2 className="m-0 text-[17px] font-semibold text-gyment-text">{title}</h2>
        <p className="m-0 mt-1 text-[13px] text-gyment-muted">{subtitle}</p>
      </div>
      <div className="px-5 sm:px-6 py-5 space-y-5">{children}</div>
      {footer && <div className="px-5 sm:px-6 py-3.5 border-t border-primary/10 bg-primary/[0.025] flex items-center justify-end gap-2">{footer}</div>}
    </section>
  );
}

export function SaveBar({ dirty, saving, onReset, label = 'Save changes' }: { dirty: boolean; saving: boolean; onReset?: () => void; label?: string }) {
  return (
    <>
      <AnimatePresence>{dirty && !saving && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mr-auto text-[12.5px] text-amber-700 dark:text-amber-300">You have unsaved changes</motion.span>}</AnimatePresence>
      {dirty && onReset && (
        <button type="button" className={modalCancelBtn} onClick={onReset} disabled={saving}>
          Discard
        </button>
      )}
      <button type="submit" className={modalPrimaryBtn} disabled={!dirty || saving}>
        {saving && <Loader2 className="w-4 h-4 animate-spin" />}
        {saving ? 'Saving…' : label}
      </button>
    </>
  );
}

export function Stepper({ id, value, onChange, min, max, unit }: { id: string; value: number; onChange: (v: number) => void; min: number; max: number; unit: string }) {
  const btn = 'w-10 h-10 rounded-full border border-primary/15 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] text-[18px] text-gyment-text cursor-pointer disabled:opacity-40 hover:border-primary/40 transition-colors';
  return (
    <div id={id} className="inline-flex items-center gap-2">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} aria-label="Decrease">
        −
      </button>
      <div className="min-w-[86px] text-center text-[16px] font-semibold text-gyment-text tabular-nums">
        {value} <span className="text-[12.5px] font-normal text-gyment-muted">{unit}</span>
      </div>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} aria-label="Increase">
        +
      </button>
    </div>
  );
}

export function PasswordInput({ id, value, onChange, error, autoComplete, placeholder }: { id: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} placeholder={placeholder} className={`${modalField} pr-11 ${error ? modalFieldError : ''}`} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text cursor-pointer">
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
