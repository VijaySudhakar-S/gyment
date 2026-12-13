'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { App } from 'antd';
import { ChevronLeft, ChevronRight, Dumbbell, Flame, Pencil, Plus, Scale, Target, Trash2 } from 'lucide-react';
import { BadgeRow } from '@/components/member/Badges';
import { memberAppApi } from '@/lib/api/member/memberApp.api';
import { useMemberApp } from '@/context/MemberAppContext';
import { MHeader, Rise, Stagger, fmtDay, istDay } from '@/components/member/MemberKit';
import type { MemberProgressView } from '@/types/memberApp';

const shiftMonth = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1 + by, 1)).toISOString().slice(0, 7);
};

/** Progress: check-in calendar, 6-month trend, month summary, weight. */
export default function MemberProgressPage() {
  const { home } = useMemberApp();
  const thisMonth = istDay(new Date()).slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [v, setV] = useState<MemberProgressView | null>(null);
  const [dir, setDir] = useState(0);

  const load = useCallback(async (m: string) => {
    try {
      setV(await memberAppApi.progress(m));
    } catch {
      /* keep the last view */
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => load(month), 0);
    return () => clearTimeout(t);
  }, [load, month]);

  const go = (by: number) => {
    setDir(by);
    setMonth((m) => shiftMonth(m, by));
  };

  return (
    <Stagger className="space-y-4">
      <Rise><MHeader title="My progress" subtitle="Every visit counts — here’s your story." /></Rise>

      <Rise>
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#e6f7ee] via-[#d9f2e4] to-[#c9ecd8] dark:from-[#16241c] dark:via-[#121c17] dark:to-[#0f1512] dark:ring-1 dark:ring-[#2fae68]/20 p-4">
          <span aria-hidden className="absolute -right-12 -top-16 w-48 h-48 rounded-full bg-white/40 dark:bg-white/[0.04]" />
          <div className="relative text-[12.5px] font-semibold text-[#1f8954]">{fmtDay(`${month}-15`, { month: 'long', year: 'numeric' })}</div>
          <div className="relative mt-1 flex items-baseline gap-2">
            <motion.span key={`${month}-${v?.summary.visits}`} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-[44px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[#14532d] dark:text-white">{v?.summary.visits ?? '–'}</motion.span>
            <span className="text-[15px] font-semibold text-[#14532d] dark:text-white">day{v?.summary.visits === 1 ? '' : 's'} at the gym</span>
          </div>
          <div className="relative mt-3 flex flex-wrap gap-2">
            {home?.features.streaks && <span className="h-8 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12.5px] font-semibold text-gyment-text inline-flex items-center gap-1.5"><Flame className="w-4 h-4 text-orange-500" /> Best streak {v?.summary.bestStreak ?? 0}</span>}
            {home?.features.logging && <span className="h-8 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12.5px] font-semibold text-gyment-text inline-flex items-center gap-1.5"><Dumbbell className="w-4 h-4 text-[#1f8954]" /> {v?.summary.workouts ?? 0} workouts logged</span>}
          </div>
        </div>
      </Rise>

      <Rise>
        <div className="g-card !rounded-[22px] p-4">
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Previous month" onClick={() => go(-1)} className="w-9 h-9 rounded-full hover:bg-gyment-text/[0.05] flex items-center justify-center cursor-pointer"><ChevronLeft className="w-5 h-5" /></button>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={month} initial={{ opacity: 0, y: dir >= 0 ? 8 : -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-[15px] font-semibold text-gyment-text">
                {fmtDay(`${month}-15`, { month: 'long', year: 'numeric' })}
              </motion.div>
            </AnimatePresence>
            <button type="button" aria-label="Next month" disabled={month >= thisMonth} onClick={() => go(1)} className="w-9 h-9 rounded-full hover:bg-gyment-text/[0.05] flex items-center justify-center cursor-pointer disabled:opacity-30"><ChevronRight className="w-5 h-5" /></button>
          </div>
          <MonthGrid month={month} days={v && v.month === month ? v.visitDays : []} dir={dir} />
        </div>
      </Rise>

      {v && (
        <Rise>
          <div className="g-card !rounded-[22px] p-4">
            <div className="text-[14px] font-semibold text-gyment-text">Last 6 months</div>
            <div className="mt-4 flex items-end gap-2 h-32">
              {v.trend.map((t, i) => {
                const max = Math.max(1, ...v.trend.map((x) => x.days));
                return (
                  <div key={t.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[11.5px] font-semibold tabular-nums text-gyment-muted">{t.days}</span>
                    <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(6, (t.days / max) * 100)}%` }} transition={{ delay: 0.1 + i * 0.06, type: 'spring', stiffness: 120, damping: 18 }} className={`w-full max-w-[34px] rounded-lg ${t.month === v.month ? 'bg-[#2fae68]' : 'bg-[#2fae68]/30'}`} />
                    <span className={`text-[11.5px] ${t.month === v.month ? 'font-semibold text-gyment-text' : 'text-gyment-muted'}`}>{t.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Rise>
      )}

      {home?.features.streaks && home.badges.length > 0 && (
        <Rise>
          <div className="flex items-center justify-between px-1 mb-2">
            <h2 className="m-0 text-[15px] font-semibold text-gyment-text">Badges</h2>
            <span className="text-[12.5px] text-gyment-muted">{home.badges.filter((b) => b.earned).length} of {home.badges.length}</span>
          </div>
          <BadgeRow badges={home.badges} />
        </Rise>
      )}

      {v?.measurements && <Weight v={v} onChange={() => load(month)} />}
    </Stagger>
  );
}


/** Month calendar (Monday first). Visited days are filled green; today has a ring. */
function MonthGrid({ month, days, dir }: { month: string; days: string[]; dir: number }) {
  const set = new Set(days);
  const today = istDay(new Date());
  const first = new Date(`${month}-01T12:00:00+05:30`);
  const lead = (first.getUTCDay() + 6) % 7;
  const [y, mo] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  return (
    <div className="mt-3">
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-gyment-muted">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="py-1">{d}</span>)}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={month} initial={{ opacity: 0, x: dir >= 0 ? 24 : -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir >= 0 ? -24 : 24 }} transition={{ duration: 0.22 }} className="grid grid-cols-7 gap-1">
          {cells.map((d, i) =>
            d ? (
              <div key={d} className="h-10 flex items-center justify-center">
                <motion.span
                  initial={set.has(d) ? { scale: 0 } : false}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.01 * i, type: 'spring', stiffness: 400, damping: 20 }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-[12.5px] tabular-nums ${set.has(d) ? 'bg-[#2fae68] text-white font-semibold shadow-[0_6px_14px_-6px_rgba(47,174,104,0.9)]' : d > today ? 'text-gyment-muted/40' : 'text-gyment-text'} ${d === today ? 'ring-2 ring-[#2fae68]/50 ring-offset-2 ring-offset-transparent' : ''}`}
                >
                  {Number(d.slice(8))}
                </motion.span>
              </div>
            ) : (
              <span key={`e${i}`} />
            ),
          )}
        </motion.div>
      </AnimatePresence>
      <div className="mt-2 text-center text-[12.5px] text-gyment-muted">{days.length ? `${days.length} day${days.length === 1 ? '' : 's'} at the gym` : 'No visits this month yet'}</div>
    </div>
  );
}

function Weight({ v, onChange }: { v: MemberProgressView; onChange: () => void }) {
  const { message, modal } = App.useApp();
  const [adding, setAdding] = useState(false);
  const [w, setW] = useState('');
  const [busy, setBusy] = useState(false);
  const list = (v.measurements ?? []).filter((m) => m.weightKg !== null);
  const points = [...list].reverse().slice(-12);
  const [goal, setGoal] = useState<number | null>(v.weightGoalKg);
  const [goalEdit, setGoalEdit] = useState(false);
  const [goalText, setGoalText] = useState('');
  const latest = list[0]?.weightKg ?? null;
  const toGo = goal !== null && latest !== null ? Math.round((latest - goal) * 10) / 10 : null;

  const saveGoal = async (clear = false) => {
    const n = Number(goalText);
    if (!clear && (!Number.isFinite(n) || n < 20 || n > 300)) return message.error('Enter a goal weight in kg.');
    try {
      const r = await memberAppApi.updateMe({ weightGoalKg: clear ? null : n });
      setGoal(r.weightGoalKg ?? null);
      setGoalEdit(false);
      message.success(clear ? 'Goal removed' : 'Goal saved');
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const save = async () => {
    const n = Number(w);
    if (!Number.isFinite(n) || n < 20 || n > 300) return message.error('Enter your weight in kg.');
    setBusy(true);
    try {
      await memberAppApi.addWeight(n);
      setAdding(false);
      setW('');
      message.success('Weight saved');
      onChange();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Rise>
      <div className="flex items-center justify-between px-1 mb-2">
        <h2 className="m-0 text-[15px] font-semibold text-gyment-text">Weight</h2>
        <button type="button" onClick={() => setAdding((x) => !x)} className="h-9 px-3.5 rounded-full bg-primary/10 text-primary-dark dark:text-primary text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"><Plus className="w-4 h-4" /> Add today’s</button>
      </div>
      <div className="g-card !rounded-[22px] overflow-hidden">
        <AnimatePresence initial={false}>
          {adding && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="flex items-center gap-2 p-4 border-b border-gyment-text/[0.06]">
                <div className="relative flex-1">
                  <input autoFocus type="number" inputMode="decimal" step="0.1" value={w} onChange={(e) => setW(e.target.value)} placeholder="Your weight" className="w-full h-12 pl-4 pr-12 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[16px] text-gyment-text outline-none focus:border-primary" />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] text-gyment-muted">kg</span>
                </div>
                <button type="button" disabled={busy} onClick={save} className="h-12 px-5 rounded-xl bg-primary text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60">Save</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* goal */}
        <div className="flex items-center gap-3 px-4 pt-4">
          <span className="w-10 h-10 shrink-0 rounded-2xl bg-[#2fae68]/10 text-[#1f8954] flex items-center justify-center"><Target className="w-5 h-5" /></span>
          {goalEdit ? (
            <div className="flex-1 flex items-center gap-2">
              <div className="relative flex-1">
                <input autoFocus type="number" inputMode="decimal" step="0.1" value={goalText} onChange={(e) => setGoalText(e.target.value)} placeholder="Goal weight" className="w-full h-10 pl-3 pr-10 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[15px] text-gyment-text outline-none focus:border-primary" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] text-gyment-muted">kg</span>
              </div>
              <button type="button" onClick={() => void saveGoal()} className="h-10 px-4 rounded-xl bg-primary text-white text-[13.5px] font-semibold cursor-pointer">Save</button>
              {goal !== null && <button type="button" onClick={() => void saveGoal(true)} className="h-10 px-3 rounded-xl text-[13px] font-semibold text-red-600 hover:bg-red-500/10 cursor-pointer">Remove</button>}
            </div>
          ) : (
            <>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-gyment-text">{goal !== null ? `Goal: ${goal} kg` : 'Set a weight goal'}</div>
                <div className="text-[12.5px] text-gyment-muted">
                  {goal === null ? 'See how close you are each time you weigh in.' : toGo === null ? 'Add your weight to see how far to go.' : toGo === 0 ? 'You reached your goal 🎉' : `${Math.abs(toGo)} kg to ${toGo > 0 ? 'lose' : 'gain'}`}
                </div>
              </div>
              <button type="button" aria-label={goal !== null ? 'Change goal' : 'Set goal'} onClick={() => { setGoalText(goal !== null ? String(goal) : ''); setGoalEdit(true); }} className="w-9 h-9 rounded-full text-gyment-muted hover:text-primary hover:bg-primary/10 flex items-center justify-center cursor-pointer">
                {goal !== null ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </button>
            </>
          )}
        </div>
        {points.length >= 2 && <Chart points={points.map((p) => ({ date: p.date, v: p.weightKg! }))} goal={goal} />}
        {list.length === 0 ? (
          <div className="p-6 text-center text-[13.5px] text-gyment-muted"><Scale className="mx-auto mb-2 w-6 h-6" />Add your weight to see how it changes over time.</div>
        ) : (
          <div className="divide-y divide-gyment-text/[0.06]">
            {list.slice(0, 8).map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-gyment-text tabular-nums">{m.weightKg} kg</div>
                  <div className="text-[12px] text-gyment-muted">{fmtDay(m.date, { day: 'numeric', month: 'short', year: 'numeric' })} · {m.byMe ? 'Added by you' : 'By your trainer'}</div>
                </div>
                {m.byMe && (
                  <button
                    type="button"
                    aria-label="Remove"
                    onClick={() => modal.confirm({ title: 'Remove this entry?', okText: 'Remove', okType: 'danger', centered: true, onOk: async () => { await memberAppApi.removeWeight(m.id); onChange(); } })}
                    className="w-9 h-9 rounded-full text-gyment-muted hover:text-red-600 hover:bg-red-500/10 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Rise>
  );
}

function Chart({ points, goal }: { points: { date: string; v: number }[]; goal: number | null }) {
  const w = 320, h = 110, pad = 10;
  const vs = points.map((p) => p.v);
  const all = goal !== null ? [...vs, goal] : vs;
  const min = Math.min(...all), max = Math.max(...all), span = max - min || 1;
  const goalY = goal !== null ? h - pad - ((goal - min) / span) * (h - 2 * pad) : null;
  const xy = points.map((p, i) => [pad + (i * (w - 2 * pad)) / (points.length - 1), h - pad - ((p.v - min) / span) * (h - 2 * pad)]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const diff = Math.round((vs[vs.length - 1] - vs[0]) * 10) / 10;
  return (
    <div className="px-4 pt-4">
      <div className="text-[12.5px] text-gyment-muted">{diff === 0 ? 'No change' : `${diff > 0 ? '+' : ''}${diff} kg since ${fmtDay(points[0].date)}`}</div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28">
        <defs>
          <linearGradient id="mw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2fae68" stopOpacity="0.25" /><stop offset="1" stopColor="#2fae68" stopOpacity="0" /></linearGradient>
        </defs>
        <motion.path d={`${d} L${xy[xy.length - 1][0]},${h} L${xy[0][0]},${h} Z`} fill="url(#mw)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} />
        <motion.path d={d} fill="none" stroke="#2fae68" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: 'easeOut' }} />
        {goalY !== null && (
          <g>
            <line x1={pad} x2={w - pad} y1={goalY} y2={goalY} stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="5 5" />
            <text x={w - pad} y={goalY - 5} textAnchor="end" fontSize="10" fontWeight="600" fill="#d97706">Goal {goal} kg</text>
          </g>
        )}
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 4 : 2.5} fill="#2fae68" />)}
      </svg>
    </div>
  );
}
