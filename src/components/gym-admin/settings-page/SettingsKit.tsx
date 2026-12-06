'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { modalField, modalFieldError, modalLabel } from '@/components/shared/ModalShell';

/** A settings section: title, one-line hint, body, and a save bar that only wakes up when something changed. */
export function Section({ title, hint, children, dirty, saving, onSave, onReset, saveLabel = 'Save changes', readOnly }: { title: string; hint?: string; children: React.ReactNode; dirty?: boolean; saving?: boolean; onSave?: () => void; onReset?: () => void; saveLabel?: string; readOnly?: string }) {
  return (
    <section className="g-card p-0 overflow-hidden">
      <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-gyment-text/[0.06]">
        <h2 className="m-0 text-[16px] font-semibold text-gyment-text">{title}</h2>
        {hint && <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">{hint}</p>}
      </div>
      <div className="px-5 sm:px-6 py-5">{children}</div>
      {readOnly ? (
        <div className="px-5 sm:px-6 py-3 border-t border-gyment-text/[0.06] text-[12.5px] text-gyment-muted">{readOnly}</div>
      ) : (
        onSave && (
          <div className="px-5 sm:px-6 py-3 border-t border-gyment-text/[0.06] flex items-center justify-end gap-2 bg-gyment-text/[0.015]">
            {dirty && <span className="mr-auto text-[12.5px] text-amber-700 dark:text-amber-300">You have unsaved changes</span>}
            {dirty && onReset && (
              <button type="button" onClick={onReset} disabled={saving} className="h-9 px-4 rounded-xl text-[13px] font-semibold text-gyment-muted hover:text-gyment-text cursor-pointer">
                Discard
              </button>
            )}
            <button type="button" onClick={onSave} disabled={!dirty || saving} className="h-9 px-5 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} {saveLabel}
            </button>
          </div>
        )
      )}
    </section>
  );
}

export function Field({ id, label, hint, error, children, className = '' }: { id: string; label: string; hint?: React.ReactNode; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={modalLabel}>{label}</label>
      {children}
      {error ? <p className="m-0 mt-1.5 text-[12px] text-danger">{error}</p> : hint ? <p className="m-0 mt-1.5 text-[12px] text-gyment-muted">{hint}</p> : null}
    </div>
  );
}

export const inputCls = (err?: string) => `${modalField} ${err ? modalFieldError : ''}`;

/** -/+ stepper for small whole numbers. */
export function Stepper({ id, value, onChange, min, max, suffix }: { id: string; value: number; onChange: (v: number) => void; min: number; max: number; suffix: string }) {
  const btn = 'w-10 h-10 rounded-xl border border-gyment-text/10 text-[18px] font-semibold text-gyment-text hover:bg-gyment-text/[0.04] cursor-pointer disabled:opacity-40';
  return (
    <div className="inline-flex items-center gap-2">
      <button type="button" aria-label="Less" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <input id={id} inputMode="numeric" value={value} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n))); }} className="w-14 h-10 rounded-xl border border-gyment-text/10 bg-white dark:bg-white/[0.04] text-center text-[15px] font-semibold tabular-nums outline-none focus:border-primary" />
      <button type="button" aria-label="More" className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      <span className="text-[13px] text-gyment-muted">{suffix}</span>
    </div>
  );
}

const Bone = ({ className = '' }: { className?: string }) => <span className={`block rounded-lg bg-gyment-text/[0.07] animate-pulse ${className}`} />;

/** Placeholder shaped like a settings form, shown while data loads. */
export function SettingsSkeleton({ fields = 6, hero = false }: { fields?: number; hero?: boolean }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {hero && (
        <div className="rounded-2xl p-6 bg-[#2fae68]/[0.12] flex items-center gap-5">
          <Bone className="w-[84px] h-[84px] !rounded-2xl" />
          <div className="flex-1 space-y-3"><Bone className="h-6 w-48" /><Bone className="h-4 w-64" /><div className="flex gap-2"><Bone className="h-7 w-28 !rounded-full" /><Bone className="h-7 w-28 !rounded-full" /></div></div>
        </div>
      )}
      <div className="g-card p-0 overflow-hidden">
        <div className="px-6 pt-5 pb-4 border-b border-gyment-text/[0.06] space-y-2"><Bone className="h-5 w-36" /><Bone className="h-3.5 w-72" /></div>
        <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5">
          {Array.from({ length: fields }, (_, i) => (
            <div key={i} className="space-y-2"><Bone className="h-3.5 w-24" /><Bone className="h-10 w-full !rounded-xl" /></div>
          ))}
        </div>
      </div>
    </div>
  );
}
