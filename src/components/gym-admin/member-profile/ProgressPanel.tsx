'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Minus, Ruler, Trash2 } from 'lucide-react';
import { Popconfirm } from 'antd';
import { EmptyState } from '@/components/gym-admin/shared/list/ListKit';
import type { MemberMeasurement, MemberProfile } from '@/types/memberships';
import type { RunMemberAction } from '@/types/membershipsUi';

type Key = 'weightKg' | 'bodyFat' | 'chestCm' | 'waistCm' | 'hipsCm' | 'armsCm';
/** `down` = going down is good (weight, fat, waist) */
const METRICS: { key: Key; label: string; unit: string; down: boolean }[] = [
  { key: 'weightKg', label: 'Weight', unit: 'kg', down: true },
  { key: 'bodyFat', label: 'Body fat', unit: '%', down: true },
  { key: 'waistCm', label: 'Waist', unit: 'cm', down: true },
  { key: 'chestCm', label: 'Chest', unit: 'cm', down: false },
  { key: 'hipsCm', label: 'Hips', unit: 'cm', down: true },
  { key: 'armsCm', label: 'Arms', unit: 'cm', down: false },
];
const fmt = (day: string, year = false) => new Date(`${day}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Member profile → Progress: tap a measurement card to see its chart; every recorded day listed below. */
export function ProgressPanel({ member, act, onAdd }: { member: MemberProfile; act: RunMemberAction; onAdd: () => void }) {
  // oldest first; same-day entries keep their order
  const list = useMemo(() => [...member.measurements].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), [member.measurements]);
  const stats = METRICS.map((m) => {
    const pts = list.filter((x) => x[m.key] != null).map((x) => ({ id: x.id, date: x.date, v: x[m.key] as number }));
    return { ...m, pts, now: pts.at(-1)?.v ?? null, change: pts.length >= 2 ? r1(pts.at(-1)!.v - pts[0].v) : null };
  }).filter((s) => s.pts.length);
  const [pick, setPick] = useState<Key | null>(null);
  const active = stats.find((s) => s.key === pick) ?? stats[0];

  const addBtn = (
    <button type="button" onClick={onAdd} className="h-10 px-4 rounded-full bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-transform">
      <Ruler className="w-4 h-4" /> Record today
    </button>
  );
  if (!list.length) return <EmptyState icon={Ruler} title="No measurements yet" body="Record weight and body measurements to see the member’s progress over time." action={addBtn} />;

  return (
    <div className="space-y-5 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-[16px] font-semibold text-gyment-text">Body progress</h3>
          <p className="m-0 text-[12.5px] text-gyment-muted">{list.length} record{list.length === 1 ? '' : 's'} · since {fmt(list[0].date, true)}</p>
        </div>
        {addBtn}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* chart on the left (bigger), cards on the right (compact) */}
        <div className="order-2 lg:order-1">
      {active && (
          <div className="rounded-2xl border border-primary/10 bg-white/60 dark:bg-white/[0.02] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[14px] font-semibold text-gyment-text">{active.label} over time</span>
              <span className="text-[12px] text-gyment-muted">{active.pts.length} record{active.pts.length === 1 ? '' : 's'}</span>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={active.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <Chart pts={active.pts} unit={active.unit} />
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        </div>
        <div className="order-1 lg:order-2">
      {/* one card per measurement — tap to chart it */}
        <motion.div initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 content-start">
          {stats.map((s) => {
            const on = s.key === active?.key;
            const good = s.change == null || s.change === 0 ? null : s.down ? s.change < 0 : s.change > 0;
            const Arrow = !s.change ? Minus : s.change < 0 ? ArrowDownRight : ArrowUpRight;
            return (
              <motion.button
                key={s.key}
                type="button"
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setPick(s.key)}
                className={`text-left rounded-2xl p-3 border transition-colors cursor-pointer ${on ? 'border-[#1f8954]/50 bg-[#2fae68]/[0.08]' : 'border-primary/10 bg-white/60 dark:bg-white/[0.02] hover:border-primary/30'}`}
              >
                <div className="text-[12px] text-gyment-muted">{s.label}</div>
                <div className="mt-0.5 text-[20px] font-bold tabular-nums text-gyment-text leading-tight">
                  {s.now}
                  <span className="ml-0.5 text-[12px] font-medium text-gyment-muted">{s.unit}</span>
                </div>
                <div className={`mt-0.5 inline-flex items-center gap-0.5 text-[11.5px] font-semibold ${good === null ? 'text-gyment-muted' : good ? 'text-[#1f8954]' : 'text-amber-600'}`}>
                  <Arrow className="w-3.5 h-3.5" />
                  {s.change == null ? 'first record' : `${s.change > 0 ? '+' : ''}${s.change} ${s.unit}`}
                </div>
              </motion.button>
            );
          })}
        </motion.div>
        </div>
      </div>

      {/* every record, newest first */}
      <div>
        <h4 className="m-0 mb-2 text-[13.5px] font-semibold text-gyment-text">All records</h4>
        <ul className="m-0 p-0 list-none space-y-2">
          {[...list].reverse().map((r) => (
            <Row key={r.id} r={r} onDelete={() => act({ action: 'delete_measurement', measurementId: r.id })} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function Row({ r, onDelete }: { r: MemberMeasurement; onDelete: () => void }) {
  const vals = METRICS.filter((m) => r[m.key] != null);
  return (
    <li className="group flex items-center gap-3 rounded-2xl border border-primary/10 bg-white/60 dark:bg-white/[0.02] px-3.5 py-2.5">
      <div className="w-14 shrink-0 text-center">
        <div className="text-[17px] font-bold leading-none text-gyment-text">{r.date.slice(8)}</div>
        <div className="text-[11px] text-gyment-muted">{new Date(`${r.date}T12:00:00+05:30`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })}</div>
      </div>
      <div className="min-w-0 flex-1 flex flex-wrap gap-1.5">
        {vals.map((m) => (
          <span key={m.key} className="h-7 px-2.5 rounded-full bg-gyment-text/[0.05] text-[12.5px] text-gyment-text inline-flex items-center gap-1">
            <span className="text-gyment-muted">{m.label}</span> <b className="font-semibold tabular-nums">{r[m.key]}</b>{m.unit}
          </span>
        ))}
        {r.note && <span className="w-full text-[12px] text-gyment-muted italic truncate">{r.note}</span>}
      </div>
      <Popconfirm title="Delete this record?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={onDelete}>
        <button type="button" aria-label="Delete record" className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-gyment-muted sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-danger hover:bg-red-500/10 cursor-pointer">
          <Trash2 className="w-4 h-4" />
        </button>
      </Popconfirm>
    </li>
  );
}

/** Smooth line with every point; tap or hover a point to see its date and value. */
function Chart({ pts, unit }: { pts: { id: string; date: string; v: number }[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (pts.length < 2) return <p className="m-0 py-8 text-center text-[13px] text-gyment-muted">Record it once more to see the trend.</p>;
  const W = 640, H = 180, PX = 28, PT = 24, PB = 28;
  const vs = pts.map((p) => p.v);
  const pad = Math.max(0.5, (Math.max(...vs) - Math.min(...vs)) * 0.2);
  const min = Math.min(...vs) - pad, max = Math.max(...vs) + pad;
  const x = (i: number) => PX + (i * (W - 2 * PX)) / (pts.length - 1);
  const y = (v: number) => PT + ((max - v) * (H - PT - PB)) / (max - min);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const h = hover ?? pts.length - 1;
  const step = Math.ceil(pts.length / 6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto mt-2 select-none" role="img" aria-label={`Trend in ${unit}`}>
      <defs>
        <linearGradient id="pp-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#2fae68" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#2fae68" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={PX} x2={W - PX} y1={PT + f * (H - PT - PB)} y2={PT + f * (H - PT - PB)} stroke="currentColor" className="text-gyment-text/10" strokeDasharray="3 5" />)}
      <motion.path d={`${line} L${x(pts.length - 1)},${H - PB} L${x(0)},${H - PB} Z`} fill="url(#pp-fill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
      <motion.path d={line} fill="none" stroke="#1f8954" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      {pts.map((p, i) => (
        <g key={p.id} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)} className="cursor-pointer">
          <circle cx={x(i)} cy={y(p.v)} r="14" fill="transparent" />
          <circle cx={x(i)} cy={y(p.v)} r={i === h ? 5.5 : 3.5} fill={i === h ? '#1f8954' : '#fff'} stroke="#1f8954" strokeWidth="2" />
          {(i % step === 0 || i === pts.length - 1) && <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="currentColor" className="text-gyment-muted">{fmt(p.date)}</text>}
        </g>
      ))}
      <g transform={`translate(${Math.min(Math.max(x(h), PX + 44), W - PX - 44)}, ${Math.max(y(pts[h].v) - 16, 14)})`}>
        <rect x="-44" y="-14" width="88" height="22" rx="11" fill="#1f8954" />
        <text x="0" y="1" textAnchor="middle" fontSize="12" fontWeight="600" fill="#fff">{pts[h].v} {unit} · {fmt(pts[h].date)}</text>
      </g>
    </svg>
  );
}
