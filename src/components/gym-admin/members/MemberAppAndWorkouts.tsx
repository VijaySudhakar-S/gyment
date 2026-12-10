'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { App, Tooltip } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Smartphone, KeyRound, Copy, Check, Dumbbell, Plus, Pencil, Trash2, X } from 'lucide-react';
import { useGymAdmin } from '@/context/GymAdminContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { memberAppApi, workoutsApi, WorkoutExercise, WorkoutPlanItem } from '@/lib/api/gymadmin/workouts.api';
import {
  ModalShell,
  Segmented,
  modalCancelBtn,
  modalField,
  modalLabel,
  modalPrimaryBtn,
} from '@/components/shared/ModalShell';

const card = 'g-card p-5 sm:p-6';
const errMsg = (e: unknown, fallback: string) => {
  const x = e as { response?: { data?: { message?: string } }; message?: string } | null;
  return x?.response?.data?.message || x?.message || fallback;
};

/* ------------------------------------------------------------------ */
/* Member app access (PIN)                                             */
/* ------------------------------------------------------------------ */

export function MemberAppAccessCard({ memberId, memberName }: { memberId: string; memberName: string }) {
  const { message, modal } = App.useApp();
  const { hasFeature } = useGymAdmin();
  const role = tokenStorage.getUser<{ role?: string }>()?.role;
  const [pin, setPin] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!hasFeature('member_app') || role === 'TRAINER') return null;

  const generate = async () => {
    try {
      setBusy(true);
      const res = await memberAppApi.generatePin(memberId);
      setPin(res.data?.pin || null);
    } catch (e) {
      message.error(errMsg(e, 'Could not generate a PIN'));
    } finally {
      setBusy(false);
    }
  };

  const revoke = () =>
    modal.confirm({
      title: `Turn off app access for ${memberName}?`,
      content: 'Their current PIN stops working. You can generate a new one any time.',
      okText: 'Turn off',
      okType: 'danger',
      centered: true,
      onOk: async () => {
        try {
          await memberAppApi.revoke(memberId);
          setPin(null);
          message.success('App access turned off');
        } catch (e) {
          message.error(errMsg(e, 'Could not turn off app access'));
        }
      },
    });

  return (
    <section className={card}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-primary-light text-primary-dark flex items-center justify-center">
            <Smartphone className="w-[18px] h-[18px]" />
          </span>
          <div>
            <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Member app</h3>
            <p className="m-0 text-[12.5px] text-gyment-muted">Members sign in with their phone number and a 6-digit PIN.</p>
          </div>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {pin && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-primary-light/70 dark:bg-primary/10 px-4 py-3">
              <div>
                <div className="text-[11.5px] text-primary-dark">New PIN · shown only once</div>
                <div className="font-mono text-[22px] font-semibold tracking-[0.3em] text-gyment-text">{pin}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(pin);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-primary-dark cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={generate} disabled={busy} className={modalPrimaryBtn}>
          <KeyRound className="w-4 h-4" /> {busy ? 'Generating…' : 'Generate new PIN'}
        </button>
        <button type="button" onClick={revoke} className={`${modalCancelBtn} text-danger`}>
          Turn off access
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Workout plans                                                       */
/* ------------------------------------------------------------------ */

const emptyExercise = (): WorkoutExercise => ({ day: '', name: '', sets: 3, reps: '10', weight: '', restSec: 60, notes: '' });

function WorkoutEditor({
  open,
  onClose,
  memberId,
  plan,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  memberId: string;
  plan: WorkoutPlanItem | null;
  onSaved: () => void;
}) {
  const { message } = App.useApp();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState<'on' | 'off'>('on');
  const [rows, setRows] = useState<WorkoutExercise[]>([emptyExercise()]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const h = setTimeout(() => {
      setTitle(plan?.title || '');
      setNotes(plan?.notes || '');
      setActive(plan?.isActive === false ? 'off' : 'on');
      setRows(plan?.exercises?.length ? plan.exercises.map((e) => ({ ...emptyExercise(), ...e })) : [emptyExercise()]);
    }, 0);
    return () => clearTimeout(h);
  }, [open, plan]);

  const update = (i: number, patch: Partial<WorkoutExercise>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  const save = async () => {
    const exercises = rows.filter((r) => r.name.trim());
    if (!title.trim()) return message.error('Give the plan a title');
    if (exercises.length === 0) return message.error('Add at least one exercise');
    try {
      setSaving(true);
      const body = { title: title.trim(), notes: notes.trim() || null, exercises, isActive: active === 'on' };
      if (plan) await workoutsApi.update(plan.id, body);
      else await workoutsApi.create(memberId, body);
      message.success(plan ? 'Workout plan updated' : 'Workout plan created');
      onSaved();
      onClose();
    } catch (e) {
      message.error(errMsg(e, 'Could not save the workout plan'));
    } finally {
      setSaving(false);
    }
  };

  const small = `${modalField} h-9 px-2.5 text-[13px]`;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={820}
      title={plan ? 'Edit workout plan' : 'New workout plan'}
      subtitle="Exercises the member sees in their app, grouped by day."
      bodyMaxHeight="min(66dvh, 620px)"
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn}>Cancel</button>
          <button type="button" onClick={save} disabled={saving} className={modalPrimaryBtn}>
            {saving ? 'Saving…' : plan ? 'Save changes' : 'Create plan'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-4">
        <div>
          <label className={modalLabel}>Title</label>
          <input className={modalField} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 4-week strength" autoFocus />
        </div>
        <div>
          <span className={modalLabel}>Status</span>
          <Segmented id="workout-active" value={active} onChange={setActive} options={[{ value: 'on', label: 'Active' }, { value: 'off', label: 'Paused' }]} />
        </div>
      </div>
      <div className="mt-3.5">
        <label className={modalLabel}>Notes <span className="font-normal text-gyment-muted">· optional</span></label>
        <input className={modalField} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} placeholder="Warm up 10 min before each session" />
      </div>

      <div className="mt-5">
        <div className="hidden md:grid grid-cols-[110px_1fr_64px_80px_90px_70px_32px] gap-2 px-1 pb-1.5 text-[11.5px] font-medium text-gyment-muted">
          <span>Day</span><span>Exercise</span><span>Sets</span><span>Reps</span><span>Weight</span><span>Rest (s)</span><span />
        </div>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-2 md:grid-cols-[110px_1fr_64px_80px_90px_70px_32px] gap-2 rounded-xl md:rounded-none p-2.5 md:p-0 bg-white/50 md:bg-transparent dark:bg-white/[0.03] md:dark:bg-transparent border md:border-0 border-primary/10">
              <input className={small} value={r.day} maxLength={20} onChange={(e) => update(i, { day: e.target.value })} placeholder="Day 1 / Mon" />
              <input className={`${small} col-span-2 md:col-span-1 order-first md:order-none`} value={r.name} maxLength={80} onChange={(e) => update(i, { name: e.target.value })} placeholder="Bench press" />
              <input className={small} inputMode="numeric" value={r.sets ?? ''} onChange={(e) => update(i, { sets: e.target.value === '' ? null : Math.min(100, Number(e.target.value.replace(/\D/g, ''))) })} placeholder="Sets" />
              <input className={small} value={r.reps} maxLength={20} onChange={(e) => update(i, { reps: e.target.value })} placeholder="8-10" />
              <input className={small} value={r.weight} maxLength={20} onChange={(e) => update(i, { weight: e.target.value })} placeholder="40 kg" />
              <input className={small} inputMode="numeric" value={r.restSec ?? ''} onChange={(e) => update(i, { restSec: e.target.value === '' ? null : Math.min(1800, Number(e.target.value.replace(/\D/g, ''))) })} placeholder="60" />
              <button
                type="button"
                aria-label="Remove exercise"
                onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : rs))}
                className="h-9 w-9 md:w-8 rounded-lg flex items-center justify-center text-gyment-muted hover:text-danger hover:bg-danger-light cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setRows((rs) => (rs.length < 60 ? [...rs, { ...emptyExercise(), day: rs[rs.length - 1]?.day || '' }] : rs))}
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary-dark cursor-pointer hover:underline"
        >
          <Plus className="w-4 h-4" /> Add exercise
        </button>
      </div>
    </ModalShell>
  );
}

export function MemberWorkoutsCard({ memberId }: { memberId: string }) {
  const { message, modal } = App.useApp();
  const { hasFeature } = useGymAdmin();
  const role = tokenStorage.getUser<{ role?: string }>()?.role;
  const canEdit = role !== 'RECEPTIONIST';
  const [plans, setPlans] = useState<WorkoutPlanItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<WorkoutPlanItem | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const enabled = hasFeature('trainer_workouts');

  const load = useCallback(async () => {
    try {
      const res = await workoutsApi.list(memberId);
      setPlans(res.data || []);
      setError(null);
    } catch (e) {
      setError(errMsg(e, 'Could not load workout plans'));
    }
  }, [memberId]);

  useEffect(() => {
    if (!enabled) return;
    const h = setTimeout(load, 0);
    return () => clearTimeout(h);
  }, [enabled, load]);

  if (!enabled) return null;

  const remove = (p: WorkoutPlanItem) =>
    modal.confirm({
      title: `Delete "${p.title}"?`,
      content: 'The member will no longer see this plan in their app.',
      okText: 'Delete',
      okType: 'danger',
      centered: true,
      onOk: async () => {
        try {
          await workoutsApi.remove(p.id);
          message.success('Workout plan deleted');
          load();
        } catch (e) {
          message.error(errMsg(e, 'Could not delete'));
        }
      },
    });

  return (
    <section className={card}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-primary-light text-primary-dark flex items-center justify-center">
            <Dumbbell className="w-[18px] h-[18px]" />
          </span>
          <div>
            <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Workout plans</h3>
            <p className="m-0 text-[12.5px] text-gyment-muted">Shown to the member in their app.</p>
          </div>
        </div>
        {canEdit && !error && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
            className={`${modalPrimaryBtn} h-9 px-4 text-[13px]`}
          >
            <Plus className="w-4 h-4" /> New plan
          </button>
        )}
      </div>

      <div className="mt-4">
        {error ? (
          <p className="m-0 text-[13px] text-gyment-muted">{error}</p>
        ) : plans === null ? (
          <div className="h-16 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] animate-pulse" />
        ) : plans.length === 0 ? (
          <p className="m-0 text-[13px] text-gyment-muted">No workout plans yet.</p>
        ) : (
          <div className="divide-y divide-primary/10 dark:divide-white/[0.06] rounded-xl border border-primary/15 dark:border-white/10">
            {plans.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[14px] text-gyment-text truncate">{p.title}</span>
                    {!p.isActive && <span className="text-[11px] text-gyment-muted">· paused</span>}
                  </div>
                  <div className="text-[12px] text-gyment-muted truncate">
                    {p.exercises.length} exercises{p.trainer?.name ? ` · ${p.trainer.name}` : ''} · updated{' '}
                    {new Date(p.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </div>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <Tooltip title="Edit">
                      <button type="button" onClick={() => { setEditing(p); setEditorOpen(true); }} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-gyment-bg cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <button type="button" onClick={() => remove(p)} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-danger hover:bg-danger-light cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </Tooltip>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <WorkoutEditor open={editorOpen} onClose={() => setEditorOpen(false)} memberId={memberId} plan={editing} onSaved={load} />
    </section>
  );
}
