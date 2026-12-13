'use client';

import React, { useState } from 'react';
import { App, Popconfirm } from 'antd';
import { ModalShell } from '@/components/shared/ModalShell';
import { Plus, Ruler, Trash2 } from 'lucide-react';
import { trainerApi } from '@/lib/api/trainer/trainer.api';
import type { TrainerMeasurement, TrainerMeasurementPayload } from '@/types/trainer';
import { Empty, Section, btnGhost, btnPrimary, btnSoft, field, fmtDate } from './TrainerKit';

const FIELDS: { key: keyof TrainerMeasurementPayload & keyof TrainerMeasurement; label: string; unit: string }[] = [
  { key: 'weightKg', label: 'Weight', unit: 'kg' },
  { key: 'bodyFat', label: 'Body fat', unit: '%' },
  { key: 'chestCm', label: 'Chest', unit: 'cm' },
  { key: 'waistCm', label: 'Waist', unit: 'cm' },
  { key: 'hipsCm', label: 'Hips', unit: 'cm' },
  { key: 'armsCm', label: 'Arms', unit: 'cm' },
];
const input = field;

/** Body measurements + weight trend (plan: member_progress). */
export function ProgressSection({ memberId, items, onChange }: { memberId: string; items: TrainerMeasurement[]; onChange: () => void }) {
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const weights = items.filter((m) => m.weightKg !== null).slice(0, 12).reverse();

  const remove = async (id: string) => {
    try {
      await trainerApi.deleteMeasurement(memberId, id);
      message.success('Entry deleted.');
      onChange();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not delete.');
    }
  };

  return (
    <Section title="Progress" action={<button type="button" className={btnSoft} onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Add</button>}>
      {items.length === 0 ? (
        <Empty icon={Ruler} title="No measurements yet" hint="Record weight and body measurements to track progress." />
      ) : (
        <>
          {weights.length >= 2 && <WeightChart points={weights.map((w) => ({ date: w.date, v: w.weightKg! }))} />}
          <div className="divide-y divide-gyment-border">
            {items.slice(0, 10).map((m) => (
              <div key={m.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[13.5px] font-semibold text-gyment-text">
                    {fmtDate(m.date, true)}
                    {m.byMember && <span className="px-1.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[10.5px] font-semibold">Added by member</span>}
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-gyment-muted">
                    {FIELDS.filter((f) => m[f.key] !== null).map((f) => `${f.label} ${m[f.key]}${f.unit === '%' ? '%' : ` ${f.unit}`}`).join(' · ')}
                  </div>
                  {m.note && <div className="mt-0.5 text-[12.5px] text-gyment-muted italic">{m.note}</div>}
                </div>
                <Popconfirm title="Delete this entry?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => remove(m.id)}>
                  <button type="button" aria-label="Delete entry" className="text-gyment-muted hover:text-red-600 cursor-pointer p-1"><Trash2 className="w-4 h-4" /></button>
                </Popconfirm>
              </div>
            ))}
          </div>
        </>
      )}
      {open && <AddMeasurement memberId={memberId} onClose={() => setOpen(false)} onSaved={onChange} />}
    </Section>
  );
}

function WeightChart({ points }: { points: { date: string; v: number }[] }) {
  const w = 320, h = 90, pad = 8;
  const vs = points.map((p) => p.v);
  const min = Math.min(...vs), max = Math.max(...vs), span = max - min || 1;
  const xy = points.map((p, i) => [pad + (i * (w - 2 * pad)) / (points.length - 1), h - pad - ((p.v - min) / span) * (h - 2 * pad)]);
  const diff = Math.round((vs[vs.length - 1] - vs[0]) * 10) / 10;
  return (
    <div className="px-4 pb-2">
      <div className="text-[12.5px] text-gyment-muted">
        Weight {vs[vs.length - 1]} kg <span className={diff <= 0 ? 'text-emerald-600' : 'text-amber-600'}>({diff > 0 ? '+' : ''}{diff} kg since {fmtDate(points[0].date)})</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24 mt-1" role="img" aria-label="Weight trend">
        <polyline points={xy.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth={2.2} className="text-primary" strokeLinejoin="round" strokeLinecap="round" />
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3} className="fill-primary" />)}
      </svg>
    </div>
  );
}

function AddMeasurement({ memberId, onClose, onSaved }: { memberId: string; onClose: () => void; onSaved: () => void }) {
  const { message } = App.useApp();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const [f, setF] = useState<Record<string, string>>({ date: today });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!FIELDS.some((x) => (f[x.key] ?? '').trim())) return void message.warning('Enter at least one measurement.');
    setSaving(true);
    try {
      await trainerApi.addMeasurement(memberId, f as TrainerMeasurementPayload);
      message.success('Measurements saved.');
      onSaved();
      onClose();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <ModalShell
      open
      onClose={onClose}
      width={520}
      title="Add measurements"
      subtitle="Fill only what you measured today."
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={`${btnPrimary} !h-10`} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      }
    >
      <div className="space-y-3">
        <label className="block">
          <span className="block mb-1 text-[12px] font-medium text-gyment-muted">Date</span>
          <input type="date" max={today} className={input} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map((x) => (
            <label key={x.key} className="block">
              <span className="block mb-1 text-[12px] font-medium text-gyment-muted">{x.label} ({x.unit})</span>
              <input inputMode="decimal" className={input} value={f[x.key] ?? ''} onChange={(e) => setF({ ...f, [x.key]: e.target.value })} />
            </label>
          ))}
        </div>
        <input className={input} placeholder="Note (optional)" maxLength={200} value={f.note ?? ''} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </div>
    </ModalShell>
  );
}
