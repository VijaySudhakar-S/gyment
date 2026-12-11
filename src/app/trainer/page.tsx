'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Dumbbell, Moon, Search, X } from 'lucide-react';
import { trainerApi } from '@/lib/api/trainer/trainer.api';
import { useTrainer } from '@/context/TrainerContext';
import { useDebounce } from '@/hooks/useDebounce';
import { CountUp } from '@/components/shared/CountUp';
import type { TrainerLeaderRow, TrainerFloor, TrainerMemberLite, TrainerMemberList } from '@/types/trainer';
import { AnimatedTitle, TopTitle, Avatar, Empty, ErrorLine, MembershipBadge, Rise, RowSkeleton, Stagger, fmtTime, rise, stagger } from '@/components/trainer/TrainerKit';

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()));
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
};
const todayLabel = () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });

/** Today: one clear card for my members, two nudges, and who's in the gym. */
export default function TrainerTodayPage() {
  const { me } = useTrainer();
  const workouts = !!me?.features.workouts;
  const [floor, setFloor] = useState<TrainerFloor | null>(null);
  const [floorError, setFloorError] = useState<string | null>(null);
  const [counts, setCounts] = useState<(TrainerMemberList['counts'] & { awayDays: number }) | null>(null);
  const [hello] = useState(() => ({ greet: greeting(), date: todayLabel() }));

  useEffect(() => {
    let alive = true;
    const load = () =>
      trainerApi
        .floor()
        .then((f) => alive && (setFloor(f), setFloorError(null)))
        .catch((e) => alive && setFloorError(e?.message || 'Could not load today’s check-ins.'));
    load();
    const t = setInterval(load, 60_000);
    if (workouts) trainerApi.members({ pageSize: 1 }).then((r) => alive && setCounts({ ...r.counts, awayDays: r.awayDays })).catch(() => undefined);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [workouts]);

  const link = (id: string, mine: boolean) => (workouts && mine ? `/trainer/members/${id}` : undefined);
  const first = me?.trainer.name.split(' ')[0] ?? '';
  const assigned = me?.trainer.assignedMembers ?? 0;

  return (
    <Stagger className="space-y-6">
      <TopTitle>
        <div>
          <h1 className="m-0 text-[24px] lg:text-[28px] font-bold tracking-[-0.03em] leading-tight text-gyment-text">
            <AnimatedTitle text={`${hello.greet}${first ? `, ${first}` : ''}`} />{' '}
            <motion.span className="inline-block origin-[70%_70%]" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, rotate: [0, 18, -10, 14, 0] }} transition={{ duration: 1.2, delay: 0.45 }}>👋</motion.span>
          </h1>
          <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }} className="m-0 mt-0.5 text-[14px] font-medium text-gyment-muted">{hello.date}</motion.p>
        </div>
      </TopTitle>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-6">
          {workouts ? <MyDayCard inToday={floor?.mineCount} assigned={assigned} gymToday={floor?.total} /> : <GymTodayCard gymToday={floor?.total} />}

          {workouts && counts && (
            <Rise>
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Needs your attention</h2>
              </div>
              <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3">
                <Nudge href="/trainer/members?filter=no_workout" value={counts.noWorkout} title="No workout plan" text="Make a plan" icon={Dumbbell} tone="mint" />
                <Nudge href="/trainer/members?filter=inactive" value={counts.notComing} title="Not coming" text={`No check-in for ${counts.awayDays} days`} icon={Moon} tone="cream" />
              </motion.div>
            </Rise>
          )}

          <Lookup link={link} />

          {me?.features.leaderboard && <Leaderboard />}
        </div>

        <Rise>
          <div className="flex items-center justify-between mb-1">
            <h2 className="m-0 text-[16px] font-semibold text-gyment-text">In the gym today</h2>
            {floor && <span className="text-[12.5px] text-gyment-muted tabular-nums">{floor.total} checked in</span>}
          </div>
          {floorError ? (
            <ErrorLine text={floorError} />
          ) : !floor ? (
            <RowSkeleton rows={3} />
          ) : floor.items.length === 0 ? (
            <Empty icon={Moon} title="Quiet so far" hint="Members show up here as they check in." />
          ) : (
            <motion.ul variants={stagger} initial="hidden" animate="show" className="m-0 p-0 list-none">
              {floor.items.map((m) => (
                <FloorRow key={m.id} m={m} at={m.checkInAt} href={link(m.id, m.mine)} />
              ))}
            </motion.ul>
          )}
        </Rise>
      </div>
    </Stagger>
  );
}

/** The one big card: how many of MY members came in today. */
function MyDayCard({ inToday, assigned, gymToday }: { inToday: number | undefined; assigned: number; gymToday: number | undefined }) {
  return (
    <Rise>
      <Link href="/trainer/members" className="block">
        <motion.div whileTap={{ scale: 0.985 }} className="relative overflow-hidden rounded-[28px] bg-primary/[0.2] dark:bg-primary/[0.16] border border-primary/20 text-gyment-text p-5">
          <MovingGlow />
          <motion.div aria-hidden className="absolute -right-16 -bottom-22 w-52 h-52 rounded-full border-[26px] border-primary/15" animate={{ rotate: 360, scale: [1, 1.15, 1] }} transition={{ rotate: { duration: 30, repeat: Infinity, ease: 'linear' }, scale: { duration: 6, repeat: Infinity, ease: 'easeInOut' } }} />
          <div className="relative">
            <div className="text-[13px] text-gyment-muted">Your members in today</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[44px] font-bold leading-none tracking-[-0.03em] tabular-nums text-primary-dark dark:text-primary">{inToday === undefined ? '–' : <CountUp to={inToday} />}</span>
              <span className="text-[18px] font-semibold text-gyment-muted">of {assigned}</span>
            </div>
            <div className="mt-3 inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12px] font-medium text-primary-dark dark:text-primary">
              {gymToday === undefined ? 'Loading…' : `${gymToday} in the gym today`}
            </div>
          </div>
        </motion.div>
      </Link>
    </Rise>
  );
}

/** Soft green light that drifts slowly across the card. */
function MovingGlow() {
  return (
    <>
      <motion.div aria-hidden className="absolute -top-16 -left-10 w-56 h-56 rounded-full bg-[radial-gradient(circle,rgba(47,174,104,0.35)_0%,transparent_70%)]" animate={{ x: [0, 140, 40, 0], y: [0, 30, 60, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div aria-hidden className="absolute -bottom-20 right-0 w-60 h-60 rounded-full bg-[radial-gradient(circle,rgba(134,239,172,0.4)_0%,transparent_70%)]" animate={{ x: [0, -120, -40, 0], y: [0, -30, -10, 0] }} transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }} />
    </>
  );
}

function GymTodayCard({ gymToday }: { gymToday: number | undefined }) {
  return (
    <Rise>
      <div className="relative overflow-hidden rounded-[28px] bg-primary/[0.2] dark:bg-primary/[0.16] border border-primary/20 text-gyment-text p-5">
        <MovingGlow />
        <div aria-hidden className="absolute -right-12 -bottom-16 w-52 h-52 rounded-full border-[26px] border-primary/15" />
        <div className="relative text-[13px] text-gyment-muted">Checked in today</div>
        <div className="relative mt-1 text-[44px] font-bold leading-none tabular-nums">{gymToday === undefined ? '–' : <CountUp to={gymToday} />}</div>
        <div className="relative mt-2 text-[12.5px] text-gyment-muted">members at the gym so far</div>
      </div>
    </Rise>
  );
}

const TONES = {
  mint: { bg: 'bg-primary/[0.09]', icon: 'bg-white/85 dark:bg-white/10 text-primary-dark dark:text-primary' },
  cream: { bg: 'bg-[#f6f0dc] dark:bg-amber-500/10', icon: 'bg-white/80 dark:bg-white/10 text-[#9a7a1f] dark:text-amber-300' },
} as const;

function Nudge({ href, value, title, text, icon: Icon, tone }: { href: string; value: number; title: string; text: string; icon: React.ComponentType<{ className?: string }>; tone: keyof typeof TONES }) {
  const t = TONES[tone];
  return (
    <motion.div variants={rise} whileTap={{ scale: 0.97 }}>
      <Link href={href} className={`block rounded-[24px] p-4 ${t.bg}`}>
        <div className="flex items-center justify-between">
          <span className={`w-9 h-9 rounded-full flex items-center justify-center ${t.icon}`}><Icon className="w-4.5 h-4.5" /></span>
          <span className="text-[26px] font-bold tabular-nums text-gyment-text"><CountUp to={value} /></span>
        </div>
        <div className="mt-3 text-[14px] font-semibold text-gyment-text">{title}</div>
        <div className="mt-0.5 flex items-center gap-1 text-[12.5px] text-gyment-muted">{text} <ArrowRight className="w-3.5 h-3.5" /></div>
      </Link>
    </motion.div>
  );
}

/** A plain row (no card) — the list breathes on the page background. */
function FloorRow({ m, at, href }: { m: TrainerMemberLite; at?: string; href?: string }) {
  const body = (
    <div className="flex items-center gap-3 py-2.5">
      <Avatar name={m.name} src={m.avatar} size={42} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-[14.5px] font-semibold text-gyment-text">{m.name}</span>
          {m.mine && <span className="shrink-0 h-5 px-2 rounded-full bg-primary/12 text-[10.5px] font-bold text-primary-dark dark:text-primary inline-flex items-center">Yours</span>}
        </div>
        <div className="text-[12.5px] text-gyment-muted truncate">{at ? `in at ${fmtTime(at)}` : m.memberCode}</div>
      </div>
      <MembershipBadge state={m.membership} />
    </div>
  );
  return <motion.li variants={rise} className="border-b border-gyment-border/70 last:border-0">{href ? <Link href={href} className="block active:opacity-70">{body}</Link> : body}</motion.li>;
}

function Lookup({ link }: { link: (id: string, mine: boolean) => string | undefined }) {
  const [q, setQ] = useState('');
  const dq = useDebounce(q.trim(), 300);
  const [result, setResult] = useState<{ q: string; items: TrainerMemberLite[] } | null>(null);

  useEffect(() => {
    if (dq.length < 2) return;
    let alive = true;
    trainerApi
      .lookup(dq)
      .then((items) => alive && setResult({ q: dq, items }))
      .catch(() => alive && setResult({ q: dq, items: [] }));
    return () => {
      alive = false;
    };
  }, [dq]);

  const showing = dq.length >= 2;
  return (
    <Rise>
      <label className="flex items-center gap-2.5 h-12 px-4 rounded-full bg-gyment-text/[0.045] focus-within:bg-transparent focus-within:ring-2 focus-within:ring-primary/40 transition">
        <Search className="w-4.5 h-4.5 text-gyment-muted shrink-0" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find any member by name or code" className="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-gyment-text placeholder:text-gyment-muted" />
        {q && (
          <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted cursor-pointer"><X className="w-4 h-4" /></button>
        )}
      </label>
      {showing && (
        <div className="mt-2 px-1">
          {result?.q !== dq ? (
            <RowSkeleton rows={2} />
          ) : result.items.length === 0 ? (
            <p className="m-0 py-3 text-[13.5px] text-gyment-muted">No member matches “{dq}”.</p>
          ) : (
            <motion.ul variants={stagger} initial="hidden" animate="show" className="m-0 p-0 list-none">
              {result.items.map((m) => (
                <FloorRow key={m.id} m={m} href={link(m.id, m.mine)} />
              ))}
            </motion.ul>
          )}
        </div>
      )}
    </Rise>
  );
}

/** member_leaderboard: my members with the most check-in days this month. */
function Leaderboard() {
  const [rows, setRows] = useState<TrainerLeaderRow[] | null>(null);
  useEffect(() => {
    let alive = true;
    trainerApi.leaderboard().then((r) => alive && setRows(r)).catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, []);
  const medal = ['🥇', '🥈', '🥉'];
  return (
    <Rise>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Top this month</h2>
        <span className="text-[12.5px] text-gyment-muted">check-in days</span>
      </div>
      {!rows ? (
        <RowSkeleton rows={3} />
      ) : rows.length === 0 ? (
        <p className="m-0 text-[13.5px] text-gyment-muted">No check-ins from your members this month yet.</p>
      ) : (
        <motion.ul variants={stagger} initial="hidden" animate="show" className="m-0 p-0 list-none space-y-2">
          {rows.map((r, i) => (
            <motion.li key={r.id} variants={rise}>
              <Link href={`/trainer/members/${r.id}`} className="flex items-center gap-3 rounded-2xl bg-gyment-text/[0.035] px-3 py-2.5 active:opacity-70">
                <span className="w-7 text-center text-[18px]">{medal[i] ?? <span className="text-[13px] font-bold text-gyment-muted">{i + 1}</span>}</span>
                <Avatar name={r.name} src={r.avatar} size={36} />
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-gyment-text">{r.name}</span>
                <span className="text-[15px] font-bold tabular-nums text-primary-dark dark:text-primary">{r.days}</span>
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </Rise>
  );
}
