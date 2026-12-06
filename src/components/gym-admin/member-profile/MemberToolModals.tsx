'use client';

import React, { useState } from 'react';
import { QRCode } from 'antd';
import { Download, Loader2, Printer } from 'lucide-react';
import { ModalShell, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { fmtDate } from '@/lib/formatters';
import type { TrainerOption } from '@/types/team';
import type { MemberToolModalProps } from '@/types/membershipsUi';

const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const addDays = (day: string, n: number) => istDay(new Date(new Date(`${day}T12:00:00+05:30`).getTime() + n * 86_400_000));
const diffDays = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00+05:30`).getTime() - new Date(`${a}T12:00:00+05:30`).getTime()) / 86_400_000) + 1;

/** Shared open/reset + busy/error handling for the small forms below. */
function useForm<T>(open: boolean, init: () => T) {
  const [v, setV] = useState<T>(init);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(false);
  if (open !== was) {
    setWas(open);
    if (open) {
      setV(init());
      setErr('');
    }
  }
  const run = async (fn: () => Promise<boolean>, onClose: () => void) => {
    setBusy(true);
    try {
      if (await fn()) onClose();
    } catch (e) {
      setErr((e as Error).message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };
  return { v, set: (p: Partial<T>) => setV((x) => ({ ...x, ...p })), err, setErr, busy, run };
}

function Footer({ formId, busy, label, onClose }: { formId: string; busy: boolean; label: string; onClose: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
        Cancel
      </button>
      <button type="submit" form={formId} className={modalPrimaryBtn} disabled={busy}>
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} {label}
      </button>
    </div>
  );
}

const Err = ({ msg }: { msg: string }) => (msg ? <p className="m-0 text-[12.5px] text-danger">{msg}</p> : null);

/* ───────── Freeze ───────── */

export function FreezeModal({ open, member: m, onClose, act }: MemberToolModalProps) {
  const today = istDay(new Date());
  const f = useForm(open, () => ({ start: today, end: addDays(today, 13), reason: '' }));
  const days = f.v.end >= f.v.start ? diffDays(f.v.start, f.v.end) : 0;
  const newEnd = m?.current && days > 0 ? fmtDate(new Date(new Date(m.current.endDate).getTime() + days * 86_400_000).toISOString()) : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!days) return f.setErr('End date must be on or after the start date.');
    if (days > 90) return f.setErr('A freeze can be at most 90 days.');
    f.run(() => act({ action: 'freeze', startDate: f.v.start, endDate: f.v.end, reason: f.v.reason.trim() || undefined }), onClose);
  };
  return (
    <ModalShell open={open} onClose={f.busy ? () => undefined : onClose} title="Freeze membership" subtitle="Pause for travel, illness or injury. The plan end date moves later by the same days." width={460} footer={<Footer formId="freeze-f" busy={f.busy} label={days ? `Freeze ${days} day${days === 1 ? '' : 's'}` : 'Freeze'} onClose={onClose} />}>
      <form id="freeze-f" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="fz-s" className={modalLabel}>From</label>
            <input id="fz-s" type="date" min={today} value={f.v.start} onChange={(e) => f.set({ start: e.target.value })} className={modalField} />
          </div>
          <div>
            <label htmlFor="fz-e" className={modalLabel}>Until (inclusive)</label>
            <input id="fz-e" type="date" min={f.v.start} value={f.v.end} onChange={(e) => f.set({ end: e.target.value })} className={modalField} />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[7, 14, 30].map((n) => (
            <button key={n} type="button" onClick={() => f.set({ end: addDays(f.v.start, n - 1) })} className={`h-8 px-3 rounded-lg text-[12.5px] font-medium cursor-pointer border ${days === n ? 'border-primary bg-primary/10 text-primary-dark' : 'border-gyment-text/10 text-gyment-muted hover:text-gyment-text'}`}>
              {n} days
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="fz-r" className={modalLabel}>Reason <span className="text-gyment-muted font-normal">(optional)</span></label>
          <input id="fz-r" value={f.v.reason} onChange={(e) => f.set({ reason: e.target.value })} className={modalField} placeholder="e.g. Travelling to hometown" />
        </div>
        {newEnd && <div className="rounded-xl bg-sky-50 dark:bg-sky-500/10 px-3.5 py-2.5 text-[13px] text-sky-800 dark:text-sky-200">Plan will now end on <b>{newEnd}</b>. Check-in is blocked during the freeze.</div>}
        <Err msg={f.err} />
      </form>
    </ModalShell>
  );
}

/* ───────── Free days ───────── */

export function AddDaysModal({ open, member: m, onClose, act }: MemberToolModalProps) {
  const f = useForm(open, () => ({ days: '7', reason: '' }));
  const n = Number(f.v.days);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(n) || n < 1 || n > 60) return f.setErr('Enter 1 to 60 days.');
    if (!f.v.reason.trim()) return f.setErr('Add a short reason so the team knows why.');
    f.run(() => act({ action: 'add_days', days: n, reason: f.v.reason.trim() }), onClose);
  };
  const newEnd = m?.current && n > 0 ? fmtDate(new Date(new Date(m.current.endDate).getTime() + n * 86_400_000).toISOString()) : null;
  return (
    <ModalShell open={open} onClose={f.busy ? () => undefined : onClose} title="Add free days" subtitle={m?.current ? `${m.current.plan.name} ends ${fmtDate(m.current.endDate)}` : undefined} width={440} footer={<Footer formId="days-f" busy={f.busy} label="Add days" onClose={onClose} />}>
      <form id="days-f" onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="ad-n" className={modalLabel}>Days</label>
          <div className="flex gap-1.5">
            <input id="ad-n" inputMode="numeric" value={f.v.days} onChange={(e) => f.set({ days: e.target.value.replace(/\D/g, '') })} className={`${modalField} !w-24`} />
            {[3, 7, 15, 30].map((d) => (
              <button key={d} type="button" onClick={() => f.set({ days: String(d) })} className={`h-10 px-3 rounded-xl text-[12.5px] font-medium cursor-pointer border ${n === d ? 'border-primary bg-primary/10 text-primary-dark' : 'border-gyment-text/10 text-gyment-muted'}`}>
                +{d}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="ad-r" className={modalLabel}>Reason</label>
          <input id="ad-r" value={f.v.reason} onChange={(e) => f.set({ reason: e.target.value })} className={modalField} placeholder="e.g. Gym closed for Diwali" />
        </div>
        {newEnd && <p className="m-0 text-[13px] text-gyment-muted">New end date: <b className="text-gyment-text">{newEnd}</b></p>}
        <Err msg={f.err} />
      </form>
    </ModalShell>
  );
}

/* ───────── Trainer ───────── */

export function TrainerModal({ open, member: m, onClose, act, trainers }: MemberToolModalProps & { trainers: TrainerOption[] }) {
  const f = useForm(open, () => ({ id: m?.trainer?.id ?? '' }));
  const list = trainers.filter((t) => t.status === 'ACTIVE');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    f.run(() => act({ action: 'set_trainer', trainerId: f.v.id || null }), onClose);
  };
  return (
    <ModalShell open={open} onClose={f.busy ? () => undefined : onClose} title="Change trainer" width={440} footer={<Footer formId="tr-f" busy={f.busy} label="Save" onClose={onClose} />}>
      <form id="tr-f" onSubmit={submit} className="space-y-1.5 max-h-[50vh] overflow-y-auto">
        {[{ id: '', name: 'No trainer', specialization: null }, ...list].map((t) => (
          <label key={t.id || 'none'} className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl cursor-pointer border ${f.v.id === t.id ? 'border-primary bg-primary/[0.06]' : 'border-gyment-text/[0.07] hover:bg-gyment-text/[0.02]'}`}>
            <input type="radio" name="trainer" checked={f.v.id === t.id} onChange={() => f.set({ id: t.id })} className="accent-[#1f8954]" />
            <span className="flex-1 text-[14px] text-gyment-text">{t.name}</span>
            {t.specialization && <span className="text-[12px] text-gyment-muted">{t.specialization}</span>}
          </label>
        ))}
        {!list.length && <p className="m-0 text-[13px] text-gyment-muted px-1">No active trainers yet. Add one on the Trainers page.</p>}
        <Err msg={f.err} />
      </form>
    </ModalShell>
  );
}

/* ───────── Health & emergency ───────── */

export function HealthModal({ open, member: m, onClose, act }: MemberToolModalProps) {
  const f = useForm(open, () => ({ goal: m?.goal ?? '', medicalNotes: m?.medicalNotes ?? '', emergencyName: m?.emergencyName ?? '', emergencyPhone: m?.emergencyPhone ?? '' }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    f.run(() => act({ action: 'health', ...f.v }), onClose);
  };
  return (
    <ModalShell open={open} onClose={f.busy ? () => undefined : onClose} title="Health & emergency" subtitle="Shown to your team on the profile." width={500} footer={<Footer formId="hl-f" busy={f.busy} label="Save" onClose={onClose} />}>
      <form id="hl-f" onSubmit={submit} className="space-y-4">
        <div>
          <span className={modalLabel}>Fitness goal</span>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {['Weight loss', 'Muscle gain', 'General fitness', 'Strength', 'Endurance'].map((g) => (
              <button key={g} type="button" onClick={() => f.set({ goal: g })} className={`h-8 px-3 rounded-lg text-[12.5px] cursor-pointer border ${f.v.goal === g ? 'border-primary bg-primary/10 text-primary-dark font-medium' : 'border-gyment-text/10 text-gyment-muted'}`}>
                {g}
              </button>
            ))}
          </div>
          <input aria-label="Fitness goal" value={f.v.goal} onChange={(e) => f.set({ goal: e.target.value })} className={modalField} placeholder="Or type a goal" />
        </div>
        <div>
          <label htmlFor="hl-m" className={modalLabel}>Medical notes <span className="text-gyment-muted font-normal">(injuries, BP, diabetes …)</span></label>
          <textarea id="hl-m" rows={3} value={f.v.medicalNotes} onChange={(e) => f.set({ medicalNotes: e.target.value })} className={`${modalField} !h-auto py-2.5`} placeholder="e.g. Lower back pain — avoid heavy deadlifts" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="hl-en" className={modalLabel}>Emergency contact</label>
            <input id="hl-en" value={f.v.emergencyName} onChange={(e) => f.set({ emergencyName: e.target.value })} className={modalField} placeholder="Name" />
          </div>
          <div>
            <label htmlFor="hl-ep" className={modalLabel}>Their mobile</label>
            <input id="hl-ep" inputMode="tel" value={f.v.emergencyPhone} onChange={(e) => f.set({ emergencyPhone: e.target.value })} className={`${modalField} ${f.err.includes('mobile') ? modalFieldError : ''}`} placeholder="98xxxxxxxx" />
          </div>
        </div>
        <Err msg={f.err} />
      </form>
    </ModalShell>
  );
}

/* ───────── Body measurements ───────── */

const FIELDS = [
  ['weightKg', 'Weight', 'kg'],
  ['bodyFat', 'Body fat', '%'],
  ['chestCm', 'Chest', 'cm'],
  ['waistCm', 'Waist', 'cm'],
  ['hipsCm', 'Hips', 'cm'],
  ['armsCm', 'Arms', 'cm'],
] as const;

export function MeasurementModal({ open, member: m, onClose, act }: MemberToolModalProps) {
  const last = m?.measurements[m.measurements.length - 1];
  const f = useForm(open, () => ({ date: istDay(new Date()), weightKg: '', bodyFat: '', chestCm: '', waistCm: '', hipsCm: '', armsCm: '', note: '' }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    f.run(() => act({ action: 'add_measurement', ...f.v }), onClose);
  };
  return (
    <ModalShell open={open} onClose={f.busy ? () => undefined : onClose} title="Record measurements" subtitle={last ? `Last recorded ${fmtDate(`${last.date}T00:00:00+05:30`)}` : 'Fill only what you measured.'} width={500} footer={<Footer formId="ms-f" busy={f.busy} label="Save" onClose={onClose} />}>
      <form id="ms-f" onSubmit={submit} className="space-y-4">
        <div className="w-44">
          <label htmlFor="ms-d" className={modalLabel}>Date</label>
          <input id="ms-d" type="date" max={istDay(new Date())} value={f.v.date} onChange={(e) => f.set({ date: e.target.value })} className={modalField} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {FIELDS.map(([k, label, unit]) => (
            <div key={k}>
              <label htmlFor={`ms-${k}`} className={modalLabel}>{label}</label>
              <div className="relative">
                <input id={`ms-${k}`} inputMode="decimal" value={f.v[k]} onChange={(e) => f.set({ [k]: e.target.value.replace(/[^\d.]/g, '') } as Partial<typeof f.v>)} className={`${modalField} !pr-10`} placeholder={last?.[k] != null ? String(last[k]) : ''} />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-gyment-muted pointer-events-none">{unit}</span>
              </div>
            </div>
          ))}
        </div>
        <div>
          <label htmlFor="ms-n" className={modalLabel}>Note <span className="text-gyment-muted font-normal">(optional)</span></label>
          <input id="ms-n" value={f.v.note} onChange={(e) => f.set({ note: e.target.value })} className={modalField} placeholder="e.g. Morning, before workout" />
        </div>
        <Err msg={f.err} />
      </form>
    </ModalShell>
  );
}

/* ───────── Member QR ───────── */

export function MemberQrModal({ open, member: m, onClose }: Omit<MemberToolModalProps, 'act'>) {
  if (!m) return null;
  const download = () => {
    const canvas = document.querySelector<HTMLCanvasElement>('#member-qr canvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${m.memberCode}-checkin-qr.png`;
    a.click();
  };
  const print = () => {
    const canvas = document.querySelector<HTMLCanvasElement>('#member-qr canvas');
    const w = window.open('', '_blank', 'width=420,height=560');
    if (!w || !canvas) return;
    w.document.write(`<!doctype html><html><head><title>${m.memberCode}</title></head><body style="font-family:system-ui;text-align:center;padding:24px">
      <div style="display:inline-block;border:1px solid #dfe6e2;border-radius:16px;padding:20px 24px">
      <div style="font-weight:700;font-size:16px">${m.gymName.replace(/</g, '')}</div>
      <img src="${canvas.toDataURL('image/png')}" style="width:200px;height:200px;margin:12px 0" />
      <div style="font-weight:600">${m.name.replace(/</g, '')}</div><div style="color:#6b756f;font-size:13px">${m.memberCode}</div></div>
      <script>setTimeout(()=>window.print(),300)</script></body></html>`);
    w.document.close();
  };
  return (
    <ModalShell open={open} onClose={onClose} title="Check-in QR" subtitle="The front desk scans this to check the member in. Share it to their phone or print a card." width={400}>
      <div className="flex flex-col items-center gap-4 pb-1">
        <div id="member-qr" className="rounded-2xl border border-gyment-text/[0.08] p-4 bg-white">
          <QRCode value={m.qrToken} size={220} color="#14301f" bordered={false} errorLevel="M" />
        </div>
        <div className="text-center">
          <div className="text-[15px] font-semibold text-gyment-text">{m.name}</div>
          <div className="text-[12.5px] text-gyment-muted tabular-nums">{m.memberCode}</div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={download} className="h-10 px-4 rounded-xl border border-gyment-text/10 text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-gyment-text/[0.03]">
            <Download className="w-4 h-4" /> Download
          </button>
          <button type="button" onClick={print} className="h-10 px-4 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer">
            <Printer className="w-4 h-4" /> Print card
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
