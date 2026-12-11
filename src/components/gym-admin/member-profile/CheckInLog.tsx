'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, ChevronLeft, ChevronRight, Clock, Flame, QrCode, Star } from 'lucide-react';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { useApi } from '@/hooks/useApi';
import type { CheckInLogDay } from '@/types/memberships';

const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const shift = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Member profile → Check-in log: month calendar on the left, that month's details and a 6-month trend on the right. */
export function CheckInLog({ memberId }: { memberId: string }) {
  const thisMonth = istDay(new Date()).slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [dir, setDir] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const api = useApi(() => membersApi.checkIns(memberId, month), [memberId, month]);
  const d = api.data && api.data.month === month ? api.data : null;

  const go = (by: number) => {
    setDir(by);
    setPicked(null);
    setMonth((m) => shift(m, by));
  };
  const canPrev = !!d && month > d.firstMonth;
  const canNext = month < thisMonth;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* calendar */}
      <section className="rounded-2xl border border-primary/10 bg-white/60 dark:bg-white/[0.02] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => go(-1)} disabled={!canPrev} aria-label="Previous month" className="w-9 h-9 rounded-full flex items-center justify-center text-gyment-text hover:bg-gyment-text/[0.05] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"><ChevronLeft className="w-5 h-5" /></button>
          <div className="text-center">
            <div className="text-[16px] font-semibold text-gyment-text">{d?.label ?? new Date(`${month}-01T00:00:00+05:30`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</div>
            {month !== thisMonth && <button type="button" onClick={() => { setDir(1); setPicked(null); setMonth(thisMonth); }} className="text-[12px] font-semibold text-primary-dark dark:text-primary cursor-pointer">Back to this month</button>}
          </div>
          <button type="button" onClick={() => go(1)} disabled={!canNext} aria-label="Next month" className="w-9 h-9 rounded-full flex items-center justify-center text-gyment-text hover:bg-gyment-text/[0.05] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"><ChevronRight className="w-5 h-5" /></button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11.5px] font-medium text-gyment-muted">
          {WEEK.map((w, i) => <span key={i}>{w}</span>)}
        </div>
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={month}
            custom={dir}
            initial={{ opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -24 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mt-1.5"
          >
            <MonthGrid month={month} days={d?.days ?? null} picked={picked} onPick={setPicked} />
          </motion.div>
        </AnimatePresence>

        <div className="mt-3 flex items-center gap-4 text-[11.5px] text-gyment-muted">
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-primary" /> Came</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-gyment-text/[0.07]" /> Didn’t come</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded ring-2 ring-primary/60" /> Today</span>
        </div>

        <AnimatePresence>
          {picked && d && (
            <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="m-0 mt-3 rounded-xl bg-primary/[0.07] px-3 py-2 text-[13px] text-gyment-text">
              {(() => {
                const v = d.days.find((x) => x.day === picked);
                const nice = new Date(`${picked}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
                return v ? <>{nice} · came at <b>{time(v.at)}</b> · {v.method === 'QR_CODE' ? 'scanned QR' : 'front desk'}</> : <>{nice} · didn’t come</>;
              })()}
            </motion.p>
          )}
        </AnimatePresence>
      </section>

      {/* details */}
      <section className="space-y-4">
        {!d ? (
          <div className="grid grid-cols-2 gap-2.5">{[0, 1, 2, 3].map((i) => <span key={i} className="g-bone h-20 !rounded-2xl" />)}</div>
        ) : (
          <>
            <div className="rounded-2xl bg-primary/[0.08] p-4">
              <div className="text-[12.5px] text-gyment-muted">{d.label}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[32px] font-bold leading-none tabular-nums text-primary-dark dark:text-primary">{d.summary.daysCame}</span>
                <span className="text-[14px] text-gyment-text">day{d.summary.daysCame === 1 ? '' : 's'} came, out of {d.summary.daysSoFar}</span>
              </div>
              <div className="mt-3 h-2 rounded-full bg-white/80 dark:bg-white/10 overflow-hidden">
                <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${d.summary.daysSoFar ? Math.round((d.summary.daysCame / d.summary.daysSoFar) * 100) : 0}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Fact icon={Flame} label="Longest streak" value={d.summary.longestStreak ? `${d.summary.longestStreak} day${d.summary.longestStreak === 1 ? '' : 's'} in a row` : '—'} />
              <Fact icon={Clock} label="Usually comes" value={d.summary.usualTime ?? '—'} />
              <Fact icon={Star} label="Most often on" value={d.summary.busiestDay ?? '—'} />
              <Fact icon={QrCode} label="How they checked in" value={d.summary.daysCame ? `${d.summary.qr} QR · ${d.summary.frontDesk} desk` : '—'} />
            </div>

            <Trend trend={d.trend} current={month} onPick={(m) => { setDir(m > month ? 1 : -1); setPicked(null); setMonth(m); }} />
          </>
        )}
        {api.error && !d && <p className="m-0 text-[13px] text-red-600">{api.error.message}</p>}
      </section>
    </div>
  );
}

function MonthGrid({ month, days, picked, onPick }: { month: string; days: CheckInLogDay[] | null; picked: string | null; onPick: (d: string | null) => void }) {
  const came = new Set((days ?? []).map((x) => x.day));
  const todayKey = istDay(new Date());
  const first = new Date(`${month}-01T12:00:00+05:30`);
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const [y, m] = month.split('-').map(Number);
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {cells.map((k, i) => {
        if (!k) return <span key={`e${i}`} />;
        const future = k > todayKey;
        const on = came.has(k);
        return (
          <motion.button
            key={k}
            type="button"
            disabled={future || !days}
            onClick={() => onPick(picked === k ? null : k)}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: Math.min(i, 40) * 0.008 }}
            className={`aspect-square rounded-xl text-[13px] font-semibold tabular-nums flex items-center justify-center transition-colors ${
              future ? 'text-gyment-muted/50 border border-dashed border-gyment-text/10 cursor-default' : on ? 'bg-primary text-white shadow-[0_4px_12px_-6px_rgba(31,137,84,0.8)] cursor-pointer' : 'bg-gyment-text/[0.05] text-gyment-text hover:bg-gyment-text/[0.09] cursor-pointer'
            } ${k === todayKey ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-[#141414] ring-primary/60' : ''} ${picked === k ? 'outline-2 outline-offset-2 outline-gyment-text/40' : ''}`}
          >
            {Number(k.slice(8))}
          </motion.button>
        );
      })}
    </div>
  );
}

function Fact({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-primary/10 bg-white/60 dark:bg-white/[0.02] p-3">
      <div className="flex items-center gap-1.5 text-[11.5px] text-gyment-muted"><Icon className="w-3.5 h-3.5" /> {label}</div>
      <div className="mt-1 text-[14px] font-semibold text-gyment-text">{value}</div>
    </div>
  );
}

/** Days came per month for the last 6 months — tap a bar to open that month. */
function Trend({ trend, current, onPick }: { trend: { month: string; label: string; days: number }[]; current: string; onPick: (m: string) => void }) {
  const max = Math.max(1, ...trend.map((t) => t.days));
  return (
    <div className="rounded-2xl border border-primary/10 bg-white/60 dark:bg-white/[0.02] p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-gyment-text"><CalendarCheck className="w-4 h-4 text-primary" /> Days came per month</div>
        <span className="text-[11.5px] text-gyment-muted">last 6 months</span>
      </div>
      <div className="mt-4 h-28 flex items-end gap-2">
        {trend.map((t, i) => {
          const on = t.month === current;
          return (
            <button key={t.month} type="button" onClick={() => onPick(t.month)} className="flex-1 h-full flex flex-col items-center justify-end gap-1 cursor-pointer group">
              <span className={`text-[11.5px] font-semibold tabular-nums ${on ? 'text-primary-dark dark:text-primary' : 'text-gyment-muted'}`}>{t.days}</span>
              <motion.span
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(4, (t.days / max) * 100)}%` }}
                transition={{ duration: 0.6, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                className={`w-full max-w-9 rounded-lg ${on ? 'bg-primary' : 'bg-primary/25 group-hover:bg-primary/40'}`}
              />
              <span className={`text-[11px] ${on ? 'font-semibold text-gyment-text' : 'text-gyment-muted'}`}>{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

