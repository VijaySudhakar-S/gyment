'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { App } from 'antd';
import { Check, ChevronDown, Dumbbell, History, Loader2, Timer } from 'lucide-react';
import { memberAppApi } from '@/lib/api/member/memberApp.api';
import { useMemberApp } from '@/context/MemberAppContext';
import { Confetti } from '@/components/shared/Confetti';
import { Empty, MHeader, Rise, Stagger, fmtDay } from '@/components/member/MemberKit';
import type { MemberExercise, MemberLogEntry, MemberWorkoutView } from '@/types/memberApp';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const rest = (s: number | null) => (s ? (s >= 60 ? `${Math.round((s / 60) * 10) / 10} min rest` : `${s}s rest`) : null);

/** My workout: day tabs, exercises from my trainer, tick today's as I go. */
export default function MemberWorkoutPage() {
  const { message } = App.useApp();
  const { home } = useMemberApp();
  const [v, setV] = useState<MemberWorkoutView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [party, setParty] = useState(false);

  const load = useCallback(async () => {
    try {
      setV(await memberAppApi.workout());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const usedDays = useMemo(() => {
    const s = new Set<string>();
    v?.plans.forEach((p) => p.exercises.forEach((e) => s.add(e.day)));
    return DAYS.filter((d) => s.has(d)).concat(s.has('Any') ? ['Any'] : []);
  }, [v]);
  // open on today, even when it's a rest day (shows the next workout day)
  const current = day ?? (v ? v.todayDay : null);
  const isToday = v && (current === v.todayDay || current === 'Any');
  const logging = Boolean(home?.features.logging && v?.logged);

  const rows = useMemo(
    () => (v && current ? v.plans.flatMap((p) => p.exercises.filter((e) => e.day === current).map((e) => ({ p, e }))) : []),
    [v, current],
  );
  const loggedOf = (name: string) => v?.logged?.find((l) => l.exercise === name) ?? null;
  const doneCount = rows.filter((r) => loggedOf(r.e.name)).length;

  const tick = async (planId: string, e: MemberExercise, extra?: { reps?: string; weight?: string }) => {
    if (!v) return;
    setBusy(e.key);
    try {
      const entry = await memberAppApi.log({ planId, exercise: e.name, sets: e.sets ?? 0, reps: extra?.reps ?? (e.reps || undefined), weight: extra?.weight ?? (e.weight || undefined) });
      const logged = [...(v.logged ?? []).filter((l) => l.exercise !== e.name), entry];
      setV({ ...v, logged });
      navigator.vibrate?.(40);
      if (rows.length > 0 && rows.every((r) => logged.some((l) => l.exercise === r.e.name))) {
        setParty(true);
        setTimeout(() => setParty(false), 4000);
      }
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const untick = async (entry: MemberLogEntry, key: string) => {
    if (!v) return;
    setBusy(key);
    try {
      await memberAppApi.unlog(entry.id);
      setV({ ...v, logged: (v.logged ?? []).filter((l) => l.id !== entry.id) });
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (error) return <Empty icon={Dumbbell} title="Couldn’t load your workout" hint={error} />;
  if (!v) return <div className="space-y-3 animate-pulse"><div className="h-8 w-1/2 rounded-xl bg-gyment-text/[0.06]" /><div className="h-12 rounded-full bg-gyment-text/[0.05]" />{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-[22px] bg-gyment-text/[0.05]" />)}</div>;

  if (!v.plans.length) {
    return (
      <Stagger className="space-y-4">
        <Rise><MHeader title="My workout" /></Rise>
        <Rise><Empty icon={Dumbbell} title="No workout plan yet" hint="Your trainer will add one for you. Ask at the gym if you’d like a plan." /></Rise>
      </Stagger>
    );
  }

  return (
    <Stagger className="space-y-4">
      <Rise>
        <MHeader title="My workout" subtitle={v.plans.length === 1 ? `${v.plans[0].title}${v.plans[0].trainerName ? ` · by ${v.plans[0].trainerName}` : ''}` : `${v.plans.length} plans from your trainer`} />
      </Rise>

      {/* the whole week: days with exercises get a dot; today is marked */}
      <Rise>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${DAYS.length + (usedDays.includes('Any') ? 1 : 0)}, minmax(0, 1fr))` }}>
          {[...DAYS, ...(usedDays.includes('Any') ? ['Any'] : [])].map((d) => {
            const on = d === current;
            const has = usedDays.includes(d);
            const today = d === v.todayDay;
            return (
              <button key={d} type="button" onClick={() => { setDay(d); setOpen(null); }} className={`relative h-16 rounded-2xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${on ? 'text-white' : has ? 'bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] text-gyment-text' : 'text-gyment-muted'}`}>
                {on && <motion.span layoutId="member-day" transition={{ type: 'spring', stiffness: 450, damping: 36 }} className="absolute inset-0 rounded-2xl bg-gradient-to-b from-[#2fae68] to-[#1f8954] shadow-[0_10px_20px_-10px_rgba(31,137,84,0.9)]" />}
                <span className="relative text-[12.5px] font-semibold">{d}</span>
                <span className={`relative w-1.5 h-1.5 rounded-full ${has ? (on ? 'bg-white' : 'bg-[#2fae68]') : 'bg-transparent'}`} />
                {today && <span className={`relative text-[9.5px] font-bold uppercase tracking-wide ${on ? 'text-white/85' : 'text-[#1f8954]'}`}>Today</span>}
              </button>
            );
          })}
        </div>
      </Rise>

      {/* summary banner for the chosen day */}
      <Rise>
        <motion.div key={current} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#e6f7ee] via-[#d9f2e4] to-[#c9ecd8] dark:from-[#16241c] dark:via-[#121c17] dark:to-[#0f1512] dark:ring-1 dark:ring-[#2fae68]/20 p-4 flex items-center gap-4">
          <span aria-hidden className="absolute -right-10 -bottom-14 w-44 h-44 rounded-full bg-white/40 dark:bg-white/[0.04]" />
          <div className="relative min-w-0 flex-1">
            <div className="text-[12.5px] font-semibold text-[#1f8954]">{isToday ? 'Today' : current === 'Any' ? 'Any day' : current}</div>
            {rows.length ? (
              <>
                <div className="text-[22px] font-extrabold tracking-[-0.02em] text-[#14532d] dark:text-white">{rows.length} exercise{rows.length === 1 ? '' : 's'}</div>
                <div className="text-[12.5px] text-gyment-muted truncate">About {Math.max(10, Math.round(rows.reduce((a, r) => a + (r.e.sets ?? 3) * (1 + (r.e.restSec ?? 60) / 60), 0)))} min · {v.plans.find((p) => rows.some((r) => r.p.id === p.id))?.title}</div>
              </>
            ) : (
              <>
                <div className="text-[22px] font-extrabold tracking-[-0.02em] text-[#14532d] dark:text-white">Rest day 🌿</div>
                <div className="text-[12.5px] text-gyment-muted">{usedDays.length ? `Next workout: ${usedDays.find((d) => DAYS.indexOf(d) > DAYS.indexOf(current ?? 'Mon')) ?? usedDays[0]}` : 'Recover, stretch, walk.'}</div>
              </>
            )}
          </div>
          {logging && isToday && rows.length > 0 && <DoneRing done={doneCount} total={rows.length} />}
        </motion.div>
      </Rise>

      <Rise>
        <AnimatePresence mode="wait">
          <motion.ul key={current} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="m-0 p-0 list-none space-y-2.5">
            {rows.map(({ p, e }, i) => {
              const entry = loggedOf(e.name);
              const canLog = logging && isToday;
              return (
                <motion.li key={e.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className={`g-card !rounded-[22px] overflow-hidden transition-colors ${entry ? '!bg-[#2fae68]/[0.07]' : ''}`}>
                  <div className="flex items-center gap-3 p-4">
                    {canLog ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.85 }}
                        aria-label={entry ? `Untick ${e.name}` : `Tick ${e.name}`}
                        disabled={busy === e.key}
                        onClick={() => (entry ? untick(entry, e.key) : tick(p.id, e))}
                        className={`w-10 h-10 shrink-0 rounded-full border-2 flex items-center justify-center cursor-pointer transition-colors ${entry ? 'bg-[#2fae68] border-[#2fae68] text-white' : 'border-gyment-text/20 text-transparent hover:border-[#2fae68]'}`}
                      >
                        {busy === e.key ? <Loader2 className="w-4 h-4 animate-spin text-gyment-muted" /> : <motion.span initial={false} animate={{ scale: entry ? 1 : 0 }}><Check className="w-5 h-5" strokeWidth={3} /></motion.span>}
                      </motion.button>
                    ) : (
                      <span className="w-10 h-10 shrink-0 rounded-2xl bg-[#2fae68]/12 text-[#1f8954] flex items-center justify-center text-[14px] font-bold">{i + 1}</span>
                    )}
                    <button type="button" onClick={() => setOpen(open === e.key ? null : e.key)} className="min-w-0 flex-1 text-left cursor-pointer">
                      <div className={`text-[15px] font-semibold text-gyment-text truncate ${entry ? 'line-through decoration-[#2fae68]/60' : ''}`}>{e.name}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {entry && (entry.reps || entry.weight) ? (
                          <span className="h-6 px-2 rounded-full bg-[#2fae68]/12 text-[#1f8954] text-[11.5px] font-semibold inline-flex items-center">Did {[entry.reps, entry.weight].filter(Boolean).join(' · ')}</span>
                        ) : (
                          <>
                            {e.sets ? <span className="h-6 px-2 rounded-full bg-gyment-text/[0.05] text-[11.5px] font-semibold text-gyment-text inline-flex items-center">{e.sets} × {e.reps || '—'}</span> : e.reps ? <span className="h-6 px-2 rounded-full bg-gyment-text/[0.05] text-[11.5px] font-semibold text-gyment-text inline-flex items-center">{e.reps}</span> : null}
                            {e.weight && <span className="h-6 px-2 rounded-full bg-gyment-text/[0.05] text-[11.5px] font-semibold text-gyment-text inline-flex items-center">{e.weight}</span>}
                          </>
                        )}
                        {rest(e.restSec) && <span className="h-6 px-2 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11.5px] font-semibold inline-flex items-center gap-1"><Timer className="w-3 h-3" />{rest(e.restSec)}</span>}
                      </div>
                    </button>
                    {(e.notes || canLog) && (
                      <ChevronDown className={`w-4 h-4 shrink-0 text-gyment-muted transition-transform ${open === e.key ? 'rotate-180' : ''}`} />
                    )}
                  </div>
                  <AnimatePresence initial={false}>
                    {open === e.key && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <div className="px-4 pb-4 space-y-3">
                          {e.notes && <p className="m-0 rounded-xl bg-gyment-text/[0.04] px-3 py-2 text-[13px] text-gyment-text">💬 {e.notes}</p>}
                          {canLog && <LogForm e={e} entry={entry} onSave={(x) => tick(p.id, e, x)} busy={busy === e.key} />}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              );
            })}
          </motion.ul>
        </AnimatePresence>
      </Rise>

      {!isToday && logging && rows.length > 0 && <p className="m-0 px-1 text-[12.5px] text-gyment-muted">You can tick exercises on the day you do them.</p>}

      {v.history && v.history.length > 0 && (
        <Rise>
          <div className="flex items-center gap-2 px-1 mt-2 mb-2">
            <History className="w-4 h-4 text-gyment-muted" />
            <h2 className="m-0 text-[15px] font-semibold text-gyment-text">Last 30 days</h2>
          </div>
          <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
            {v.history.slice(0, 12).map((h) => (
              <div key={h.day} className="flex gap-3 px-4 py-3">
                <div className="w-12 shrink-0 text-center">
                  <div className="text-[17px] font-bold leading-none text-gyment-text">{h.day.slice(8)}</div>
                  <div className="text-[11px] text-gyment-muted">{fmtDay(h.day, { month: 'short' })}</div>
                </div>
                <div className="min-w-0 flex-1 text-[13px] text-gyment-text">
                  {h.items.map((x) => x.exercise).join(' · ')}
                  <div className="text-[12px] text-gyment-muted">{h.items.length} exercise{h.items.length === 1 ? '' : 's'}</div>
                </div>
              </div>
            ))}
          </div>
        </Rise>
      )}

      <AnimatePresence>{party && <Confetti />}</AnimatePresence>
    </Stagger>
  );
}

/** Optional: what I actually did (reps / weight). */
function LogForm({ e, entry, onSave, busy }: { e: MemberExercise; entry: MemberLogEntry | null; onSave: (x: { reps?: string; weight?: string }) => void; busy: boolean }) {
  const [reps, setReps] = useState(entry?.reps ?? e.reps ?? '');
  const [weight, setWeight] = useState(entry?.weight ?? e.weight ?? '');
  const input = 'w-full h-11 px-3 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[14px] text-gyment-text outline-none focus:border-primary';
  return (
    <div className="flex items-end gap-2">
      <label className="flex-1 text-[12px] text-gyment-muted">Reps<input className={input} value={reps} onChange={(x) => setReps(x.target.value)} placeholder="e.g. 12" maxLength={20} /></label>
      <label className="flex-1 text-[12px] text-gyment-muted">Weight<input className={input} value={weight} onChange={(x) => setWeight(x.target.value)} placeholder="e.g. 20 kg" maxLength={20} /></label>
      <button type="button" disabled={busy} onClick={() => onSave({ reps, weight })} className="h-11 px-4 rounded-xl bg-primary text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-60">{entry ? 'Update' : 'Done'}</button>
    </div>
  );
}

/** Ring that fills as today's exercises are ticked. */
function DoneRing({ done, total }: { done: number; total: number }) {
  const R = 26;
  const C = 2 * Math.PI * R;
  const all = done === total;
  return (
    <div className="relative w-[64px] h-[64px] shrink-0">
      <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
        <circle cx="32" cy="32" r={R} fill="none" stroke="rgba(31,137,84,0.15)" strokeWidth="6" />
        <motion.circle cx="32" cy="32" r={R} fill="none" stroke="#2fae68" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - done / total) }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        {all ? <span className="text-[20px]">💪</span> : <span className="text-[16px] font-extrabold tabular-nums text-[#14532d] dark:text-white">{done}/{total}</span>}
        {!all && <span className="mt-0.5 text-[9.5px] text-gyment-muted">done</span>}
      </div>
    </div>
  );
}
