'use client';

import React, { useMemo, useState } from 'react';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Minus, Plus, Trash2 } from 'lucide-react';
import { ModalShell, Toggle } from '@/components/shared/ModalShell';
import type { TrainerWorkoutExercise, TrainerWorkoutPayload } from '@/types/trainer';
import { btnGhost, btnPrimary, btnSoft, field } from './TrainerKit';

export interface EditorStart {
  title: string;
  notes: string | null;
  exercises: TrainerWorkoutExercise[];
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RESTS = [30, 60, 90, 120];
const COMMON = [
  'Bench press', 'Incline dumbbell press', 'Push ups', 'Chest fly', 'Squats', 'Leg press', 'Lunges', 'Leg curl', 'Leg extension', 'Calf raises',
  'Deadlift', 'Lat pulldown', 'Seated row', 'Pull ups', 'Shoulder press', 'Lateral raise', 'Bicep curl', 'Hammer curl', 'Tricep pushdown',
  'Dips', 'Plank', 'Crunches', 'Treadmill', 'Cycling', 'Skipping', 'Burpees',
];

const blank = (day: string): TrainerWorkoutExercise => ({ day, name: '', sets: 3, reps: '10', weight: '', restSec: 60, notes: '' });
const restText = (s: number | null) => (!s ? '' : s < 60 ? `${s} sec` : s % 60 === 0 ? `${s / 60} min` : `${Math.floor(s / 60)} min ${s % 60} sec`);

/**
 * Workout plan / template editor, built for phones:
 * pick a day → add exercises to that day → each exercise is one line, with simple details on tap.
 */
export function WorkoutEditor({
  open,
  kind,
  initial,
  editing,
  onClose,
  onSave,
  offerTemplate,
}: {
  open: boolean;
  kind: 'workout' | 'template';
  initial: EditorStart | null;
  editing: boolean;
  onClose: () => void;
  onSave: (p: TrainerWorkoutPayload, alsoTemplate: boolean) => Promise<void>;
  offerTemplate?: boolean;
}) {
  const { message } = App.useApp();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [showNotes, setShowNotes] = useState(!!initial?.notes);
  const [items, setItems] = useState<TrainerWorkoutExercise[]>(initial?.exercises?.length ? initial.exercises.map((x) => ({ ...blank('Mon'), ...x })) : []);
  const firstDay = items[0]?.day && DAYS.includes(items[0].day) ? items[0].day : 'Mon';
  const [day, setDay] = useState(firstDay);
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [asTemplate, setAsTemplate] = useState(false);
  const [saving, setSaving] = useState(false);

  const perDay = useMemo(() => {
    const m: Record<string, number> = {};
    for (const x of items) if (x.name.trim()) m[x.day] = (m[x.day] ?? 0) + 1;
    return m;
  }, [items]);
  const otherDays = items.some((x) => !DAYS.includes(x.day));
  const shown = items.map((x, i) => ({ x, i })).filter(({ x }) => (DAYS.includes(day) ? x.day === day : !DAYS.includes(x.day)));

  const set = (i: number, patch: Partial<TrainerWorkoutExercise>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const add = () => {
    if (items.length >= 60) return void message.warning('A plan can have up to 60 exercises.');
    setItems((xs) => [...xs, blank(day)]);
    setOpenIdx(items.length);
  };
  const remove = (i: number) => {
    setItems((xs) => xs.filter((_, j) => j !== i));
    setOpenIdx(null);
  };

  const save = async () => {
    if (!title.trim()) return void message.warning(`Give the ${kind === 'template' ? 'template' : 'plan'} a name.`);
    const exercises = items.filter((x) => x.name.trim()).map((x) => ({ ...x, name: x.name.trim() }));
    if (!exercises.length) return void message.warning('Add at least one exercise.');
    setSaving(true);
    try {
      await onSave({ title: title.trim(), notes: notes.trim() || null, exercises }, asTemplate);
      onClose();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={600}
      title={editing ? (kind === 'template' ? 'Edit template' : 'Edit workout plan') : kind === 'template' ? 'New template' : 'New workout plan'}
      subtitle={kind === 'template' ? 'Make it once, give it to any member later.' : 'The member sees this plan in their app.'}
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          {offerTemplate ? (
            <label className="flex items-center gap-2 text-[13px] text-gyment-text cursor-pointer">
              <Toggle checked={asTemplate} onChange={setAsTemplate} label="Also save as a template" /> <span className="hidden sm:inline">Also save as a template</span><span className="sm:hidden">Save as template</span>
            </label>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
            <button type="button" className={`${btnPrimary} !h-10`} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* name + note */}
        <div>
          <label className="block mb-1.5 text-[13px] font-semibold text-gyment-text">Plan name</label>
          <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'template' ? 'e.g. Beginner – Full body' : 'e.g. Fat loss – 3 days'} maxLength={80} />
          {showNotes ? (
            <textarea className={`${field} mt-2 h-auto py-2.5 min-h-[64px] resize-none`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Note for the member, e.g. Drink water between rounds" maxLength={1000} autoFocus={!initial?.notes} />
          ) : (
            <button type="button" onClick={() => setShowNotes(true)} className="mt-1.5 text-[13px] font-semibold text-primary-dark dark:text-primary cursor-pointer">+ Add a note for the member</button>
          )}
        </div>

        {/* day picker */}
        <div>
          <div className="mb-1.5 text-[13px] font-semibold text-gyment-text">Which day?</div>
          <div className="grid grid-cols-7 gap-1">
            {DAYS.map((d) => {
              const on = d === day;
              const n = perDay[d] ?? 0;
              return (
                <button key={d} type="button" onClick={() => { setDay(d); setOpenIdx(null); }} className={`relative h-11 rounded-2xl text-[12.5px] font-semibold cursor-pointer transition-colors ${on ? 'text-white' : 'text-gyment-text bg-gyment-text/[0.045]'}`}>
                  {on && <motion.span layoutId="editor-day" transition={{ type: 'spring', stiffness: 450, damping: 34 }} className="absolute inset-0 rounded-2xl bg-primary" />}
                  <span className="relative block leading-tight">{d}</span>
                  <span className={`relative block text-[10.5px] font-medium ${on ? 'text-white/85' : n ? 'text-primary-dark dark:text-primary' : 'text-gyment-muted'}`}>{n ? `${n} ex` : '—'}</span>
                </button>
              );
            })}
          </div>
          {otherDays && (
            <button type="button" onClick={() => setDay('Other')} className={`mt-1.5 text-[12.5px] font-semibold cursor-pointer ${day === 'Other' ? 'text-primary-dark dark:text-primary' : 'text-gyment-muted'}`}>Other days</button>
          )}
        </div>

        {/* exercises for the chosen day */}
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {shown.map(({ x, i }, n) => (
              <ExerciseRow key={i} n={n + 1} x={x} open={openIdx === i} onToggle={() => setOpenIdx(openIdx === i ? null : i)} onChange={(p) => set(i, p)} onRemove={() => remove(i)} />
            ))}
          </AnimatePresence>
          {shown.length === 0 && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="m-0 py-4 text-center text-[13.5px] text-gyment-muted">
              Nothing on {day === 'Other' ? 'other days' : day} yet. Add the first exercise.
            </motion.p>
          )}
          <button type="button" className={`${btnSoft} w-full !h-12 !text-[14px]`} onClick={add}>
            <Plus className="w-4.5 h-4.5" /> Add exercise to {DAYS.includes(day) ? day : 'this day'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/** One exercise: a single line; tap the chip for the details. */
function ExerciseRow({ n, x, open, onToggle, onChange, onRemove }: { n: number; x: TrainerWorkoutExercise; open: boolean; onToggle: () => void; onChange: (p: Partial<TrainerWorkoutExercise>) => void; onRemove: () => void }) {
  const repsNum = Number(x.reps);
  const [focus, setFocus] = useState(false);
  const q = x.name.trim().toLowerCase();
  const tips = focus && q.length >= 1 ? COMMON.filter((c) => c.toLowerCase().includes(q) && c.toLowerCase() !== q).slice(0, 5) : [];
  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className={`relative rounded-[18px] border transition-colors ${open ? 'border-primary/40 bg-primary/[0.04]' : 'border-gyment-border bg-gyment-text/[0.015]'}`}>
      <div className="flex items-center gap-2 p-2">
        <span className="w-7 h-7 rounded-full bg-primary/12 text-primary-dark dark:text-primary text-[12.5px] font-bold flex items-center justify-center shrink-0">{n}</span>
        <input
          value={x.name}
          onChange={(e) => onChange({ name: e.target.value })}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 150)}
          placeholder="Exercise, e.g. Squats"
          maxLength={80}
          autoFocus={!x.name}
          autoComplete="off"
          className="flex-1 min-w-0 h-9 bg-transparent outline-none text-[15px] font-medium text-gyment-text placeholder:text-gyment-muted placeholder:font-normal"
        />
        <button type="button" onClick={onToggle} aria-expanded={open} className="shrink-0 h-8 pl-3 pr-2 rounded-full bg-white/80 dark:bg-white/[0.06] border border-gyment-border text-[13px] font-semibold text-gyment-text inline-flex items-center gap-1 cursor-pointer">
          {x.sets && x.reps ? `${x.sets} × ${x.reps}` : 'Set'}
          <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown className="w-4 h-4 text-gyment-muted" /></motion.span>
        </button>
      </div>

      <AnimatePresence>
        {tips.length > 0 && (
          <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="absolute z-20 left-10 right-2 top-[46px] m-0 p-1 list-none rounded-2xl bg-[var(--card-bg)] border border-gyment-border shadow-[0_14px_30px_-14px_rgba(0,0,0,0.3)]">
            {tips.map((t) => (
              <li key={t}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange({ name: t }); setFocus(false); }} className="w-full text-left h-9 px-3 rounded-xl text-[14px] text-gyment-text hover:bg-primary/10 cursor-pointer">{t}</button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="px-2.5 pb-2.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Stepper label="Rounds" value={x.sets ?? 0} min={1} max={20} onChange={(v) => onChange({ sets: v })} />
                <Stepper label="Times" value={Number.isFinite(repsNum) && repsNum > 0 ? repsNum : 0} min={1} max={100} onChange={(v) => onChange({ reps: String(v) })} />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
                <span className="shrink-0 pr-1 text-[12.5px] font-medium text-gyment-muted">Rest</span>
                {RESTS.map((r) => (
                  <button key={r} type="button" onClick={() => onChange({ restSec: x.restSec === r ? null : r })} className={`shrink-0 h-8 px-3 rounded-full text-[12.5px] font-semibold cursor-pointer transition-colors ${x.restSec === r ? 'bg-primary text-white' : 'bg-gyment-text/[0.05] text-gyment-text'}`}>
                    {restText(r)}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input inputMode="decimal" value={x.weight} onChange={(e) => onChange({ weight: e.target.value.slice(0, 20) })} placeholder="kg" aria-label="Weight in kg" className={`${field} !h-10 !w-20 shrink-0 text-center`} />
                <input value={x.notes} onChange={(e) => onChange({ notes: e.target.value })} placeholder="Tip (optional)" aria-label="Tip for the member" maxLength={200} className={`${field} !h-10`} />
                <button type="button" onClick={onRemove} aria-label="Remove exercise" className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-red-600 hover:bg-red-500/10 cursor-pointer"><Trash2 className="w-4.5 h-4.5" /></button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const btn = 'w-9 h-9 rounded-xl bg-white/90 dark:bg-white/[0.08] border border-gyment-border flex items-center justify-center text-gyment-text cursor-pointer active:scale-95 disabled:opacity-40';
  return (
    <div className="rounded-2xl bg-gyment-text/[0.035] p-1.5 flex items-center justify-between gap-1">
      <button type="button" aria-label={`Less ${label}`} className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}><Minus className="w-4 h-4" /></button>
      <div className="text-center leading-tight">
        <motion.div key={value} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-[18px] font-bold tabular-nums text-gyment-text">{value || '–'}</motion.div>
        <div className="text-[11px] text-gyment-muted">{label}</div>
      </div>
      <button type="button" aria-label={`More ${label}`} className={btn} onClick={() => onChange(Math.min(max, (value || 0) + 1))} disabled={value >= max}><Plus className="w-4 h-4" /></button>
    </div>
  );
}
