'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, Check, ChevronRight, Dumbbell, Flame, Hourglass, Phone, QrCode, Trophy, Wallet } from 'lucide-react';
import { useMemberApp } from '@/context/MemberAppContext';
import { ScanCheckIn } from '@/components/member/ScanCheckIn';
import { BadgePop } from '@/components/member/Badges';
import { Confetti } from '@/components/shared/Confetti';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { waTo } from '@/lib/share/workoutMessages';
import { AnimatedTitle, fmtDay, fmtTime } from '@/components/member/MemberKit';
import { useAnimate, useReducedMotion } from 'framer-motion';
import type { MemberHome } from '@/types/memberApp';

const ist = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const DAY = 86_400_000;
const greeting = () => {
  const h = Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()));
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
};

/** Member home — calm and minimal: week strip, streak, check in, stats, membership, recent visits. */
export default function MemberHomePage() {
  const { home, reload } = useMemberApp();
  const [scan, setScan] = useState(false);
  const [party, setParty] = useState(false);

  if (!home) return <HomeSkeleton />;
  const canScan = home.features.qrCheckin && (home.membership.state === 'active' || home.membership.state === 'ending');

  const checkedIn = async () => {
    setScan(false);
    await reload();
    setParty(true);
    setTimeout(() => setParty(false), 4200);
  };

  return (
    <div className="space-y-4">
      <BadgePop home={home} delay={party ? 2600 : 1400} />
      <header>
        <h1 className="m-0 flex items-center gap-2 text-[24px] font-extrabold tracking-[-0.03em] text-gyment-text">
          <AnimatedTitle text={`${greeting()}, ${home.firstName}`} />
          <WavingHand />
        </h1>
        <motion.p initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.35, duration: 0.5 }} className="m-0 mt-0.5 text-[13.5px] text-gyment-muted">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}
        </motion.p>
      </header>

      <ExpiryBanner home={home} />

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
        <WeekStrip home={home} />
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 22, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.32, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
        <StreakHero home={home} canScan={canScan} onScan={() => setScan(true)} />
      </motion.div>

      <Reveal><Stats home={home} /></Reveal>

      <Reveal><Membership home={home} /></Reveal>

      {home.nextWorkout && (
        <Reveal>
        <section>
          <Title>Today’s workout</Title>
          <Link href="/member/workout" className="group flex items-center gap-3 rounded-[20px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] p-3 !text-gyment-text">
            <span className="w-11 h-11 shrink-0 rounded-2xl bg-[#2fae68]/10 text-[#1f8954] flex items-center justify-center"><Dumbbell className="w-5 h-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold truncate">{home.nextWorkout.title}</span>
              <span className="block text-[12.5px] text-gyment-muted">{home.nextWorkout.count} exercise{home.nextWorkout.count === 1 ? '' : 's'}</span>
            </span>
            <ChevronRight className="w-5 h-5 text-gyment-muted group-hover:translate-x-1 transition-transform" />
          </Link>
        </section>
        </Reveal>
      )}

      {home.recent.length > 0 && (
        <Reveal>
        <section>
          <Title>Recent visits</Title>
          <ol className="m-0 p-0 list-none relative">
            <span aria-hidden className="absolute left-[11px] top-4 bottom-4 border-l-2 border-dashed border-gyment-text/10" />
            {home.recent.map((iso, i) => (
              <motion.li key={iso} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} className="relative flex items-center gap-3 py-1.5">
                <span className="relative z-10 w-6 h-6 rounded-full bg-[#2fae68] text-white flex items-center justify-center"><Check className="w-3.5 h-3.5" strokeWidth={3} /></span>
                <span className="flex-1 flex items-center justify-between rounded-2xl bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] px-4 py-3">
                  <span className="text-[14px] font-medium text-gyment-text">{fmtDay(iso, { weekday: 'long', day: 'numeric', month: 'short' })}</span>
                  <span className="text-[12.5px] text-gyment-muted tabular-nums">{fmtTime(iso)}</span>
                </span>
              </motion.li>
            ))}
          </ol>
        </section>
        </Reveal>
      )}

      <ScanCheckIn open={scan} onClose={() => setScan(false)} onDone={checkedIn} />

      <AnimatePresence>
        {party && (
          <>
            <Confetti />
            <motion.div initial={{ opacity: 0, y: 40, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }} className="fixed inset-x-6 bottom-28 z-[70] mx-auto max-w-sm rounded-3xl bg-white dark:bg-[#11201a] p-5 text-center shadow-2xl">
              <div className="text-[34px] leading-none">🔥</div>
              <div className="mt-2 text-[18px] font-bold text-gyment-text">Checked in!</div>
              {home.streak && <div className="mt-1 text-[14px] font-semibold text-orange-600">Day {home.streak.current} streak</div>}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function Title({ children, center }: { children: React.ReactNode; center?: boolean }) {
  return <h2 className={`m-0 mb-2.5 text-[16px] font-bold text-gyment-text ${center ? 'text-center' : ''}`}>{children}</h2>;
}

/** Mon–Sun: today is a tall green pill (day + date), other days a name over a white circle. */
function WeekStrip({ home }: { home: MemberHome }) {
  const today = ist(new Date());
  const now = new Date(`${today}T12:00:00+05:30`);
  const monday = new Date(now.getTime() - ((now.getUTCDay() + 6) % 7) * DAY);
  const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getTime() + i * DAY));
  const visited = new Set(home.streak?.weekDays ?? (home.today.checkedIn ? [today] : []));
  return (
    <div className="grid grid-cols-7 gap-1 items-end -mt-1">
      {days.map((d, i) => {
        const key = ist(d);
        const isToday = key === today;
        const on = visited.has(key);
        const name = d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' });
        return (
          <motion.div key={key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }} className="flex justify-center">
            {isToday ? (
              <motion.div initial={{ y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 14, delay: 0.3 }} className="flex flex-col items-center gap-1 w-[50px] pt-1.5 pb-1 rounded-full bg-gradient-to-b from-[#2fae68] to-[#1f8954] text-white shadow-[0_12px_24px_-10px_rgba(31,137,84,0.85)]">
                <span className="text-[12px] font-semibold">{name}</span>
                <span className="relative w-10 h-10 rounded-full bg-white/20 border border-white/40 flex items-center justify-center overflow-hidden text-[15px] font-bold tabular-nums">
                  {/* after check-in the circle fills white from the bottom and a tick pops in */}
                  {on && <motion.span className="absolute inset-0 bg-white" initial={{ y: '100%' }} animate={{ y: '0%' }} transition={{ duration: 0.6, ease: 'easeOut', delay: 0.5 }} />}
                  {on ? (
                    <motion.span className="relative text-[#1f8954]" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14, delay: 1 }}><Check className="w-5 h-5" strokeWidth={3} /></motion.span>
                  ) : (
                    <span className="relative">{d.getUTCDate()}</span>
                  )}
                </span>
                <motion.span className="w-1.5 h-1.5 rounded-full bg-white" animate={{ opacity: [0.35, 1, 0.35], scale: [1, 1.4, 1] }} transition={{ duration: 1.6, repeat: Infinity }} />
              </motion.div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-[12px] font-medium text-gyment-muted">{name}</span>
                <span className={`relative w-10 h-10 rounded-full flex items-center justify-center text-[14.5px] font-semibold tabular-nums bg-white dark:bg-white/[0.06] text-gyment-text ${on ? 'border-2 border-[#2fae68]' : 'border border-gyment-text/10'}`}>
                  {d.getUTCDate()}
                  {on && <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-[#2fae68]" />}
                </span>
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

/** Streak: mint banner with the flame, big number and the gym character; then a cheer line, week count and check in. */
function StreakHero({ home, canScan, onScan }: { home: MemberHome; canScan: boolean; onScan: () => void }) {
  const s = home.streak;
  const n = s?.current ?? 0;
  const [prev, setPrev] = useState(n);
  const [bumped, setBumped] = useState(false);
  const [ripple, setRipple] = useState<{ id: number; x: number; y: number } | null>(null);
  if (prev !== n) {
    // adjusted during render: streak went up → show sparks once
    setPrev(n);
    if (n > prev) setBumped(true);
  }
  useEffect(() => {
    if (!bumped) return;
    const t = setTimeout(() => setBumped(false), 900);
    return () => clearTimeout(t);
  }, [bumped]);
  return (
    <section className="rounded-[28px] bg-white/90 dark:bg-white/[0.04] border border-gyment-text/[0.06] p-2.5 shadow-[0_20px_44px_-30px_rgba(16,60,36,0.5)]">
      {s && (
        <>
          <div className="relative rounded-[22px] bg-gradient-to-br from-[#e6f7ee] via-[#d9f2e4] to-[#c9ecd8] dark:from-[#16241c] dark:via-[#121c17] dark:to-[#0f1512] dark:ring-1 dark:ring-[#2fae68]/20  h-[152px]">
            {/* soft blob, clipped to the rounded banner */}
            <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[22px]"><span className="absolute -bottom-16 -left-10 w-60 h-32 rounded-[50%] bg-white/50 dark:bg-white/[0.04]" /></span>
            <motion.div aria-hidden className="absolute -right-2 bottom-0 w-[58%] max-w-[260px]" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0, y: [0, -6, 0] }} transition={{ opacity: { duration: 0.5 }, x: { type: 'spring', stiffness: 140, damping: 18 }, y: { duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 0.6 } }}>
              <Image src="/loginLeft3d.avif" alt="" width={520} height={520} priority className="relative w-full h-auto drop-shadow-[0_14px_20px_rgba(15,80,45,0.25)]" />
              {/* confetti squiggle + bits on the left */}
              <motion.svg aria-hidden viewBox="0 0 30 40" className="absolute left-[6%] top-[26%] w-6 h-8" animate={{ y: [0, -6, 0], rotate: [0, 12, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
                <path d="M6 4 C18 8, -2 16, 12 20 S 4 32, 22 36" fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
              </motion.svg>
              <motion.span aria-hidden className="absolute left-[2%] top-[46%] w-3 h-1.5 rounded-full bg-amber-400 rotate-[30deg]" animate={{ y: [0, -5, 0], rotate: [30, 60, 30] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }} />
              <motion.span aria-hidden className="absolute left-[16%] top-[12%] w-2.5 h-2.5 bg-[#4ade80] rotate-45 rounded-[2px]" animate={{ y: [0, -8, 0], rotate: [45, 135, 45], opacity: [0.7, 1, 0.7] }} transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }} />

              {/* sparkle burst near the phone */}
              <svg viewBox="0 0 40 40" className="absolute right-[6%] top-[16%] w-8 h-8 overflow-visible">
                {[[6, 18, 2, 4], [16, 14, 14, 2], [20, 26, 34, 22]].map(([x1, y1, x2, y2], i) => (
                  <motion.line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" animate={{ pathLength: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }} transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.15, ease: 'easeOut', repeatDelay: 0.6 }} />
                ))}
              </svg>
            </motion.div>
            <div className="relative h-full flex flex-col justify-between p-3.5">
              <div className="relative w-14 h-14">
                {n > 0 && <motion.span aria-hidden className="absolute -inset-2 rounded-full bg-orange-400/40 blur-md" animate={{ opacity: [0.4, 0.9, 0.4], scale: [0.95, 1.1, 0.95] }} transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }} />}
                <motion.span
                  className={`relative w-11 h-11 rounded-full flex items-center justify-center ring-[3px] ring-white/70 ${n > 0 ? 'bg-gradient-to-br from-amber-300 via-orange-400 to-orange-500 shadow-[0_10px_24px_-8px_rgba(249,115,22,0.9)]' : 'bg-gradient-to-br from-stone-300 to-stone-400'}`}
                  animate={n > 0 ? { scale: [1, 1.06, 0.98, 1.03, 1] } : { rotate: [0, -12, 12, -8, 8, 0] }}
                  transition={n > 0 ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.7, repeat: Infinity, repeatDelay: 3.5 }}
                >
                  <motion.span animate={n > 0 ? { y: [0, -1.5, 0.5, -1, 0], scaleY: [1, 1.08, 0.96, 1.05, 1] } : {}} transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }} style={{ originY: 1 }}>
                    <Flame className="w-[22px] h-[22px] text-white fill-white/30" />
                  </motion.span>
                </motion.span>
                {/* sparks when the streak goes up */}
                <AnimatePresence>
                  {bumped && Array.from({ length: 8 }, (_, k) => {
                    const a = (k / 8) * Math.PI * 2;
                    return (
                      <motion.span key={k} className="absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full bg-amber-400" initial={{ x: 0, y: 0, opacity: 1, scale: 1 }} animate={{ x: Math.cos(a) * 38, y: Math.sin(a) * 38, opacity: 0, scale: 0.4 }} exit={{ opacity: 0 }} transition={{ duration: 0.8, ease: 'easeOut' }} />
                    );
                  })}
                </AnimatePresence>
              </div>
              <div>
                <div className="relative h-[42px] overflow-hidden text-[42px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[#14532d] dark:text-white">
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.div key={n} initial={{ y: '100%' }} animate={{ y: '0%' }} exit={{ y: '-100%' }} transition={{ type: 'spring', stiffness: 260, damping: 22 }}>{n}</motion.div>
                  </AnimatePresence>
                </div>
                <div className="mt-0.5 text-[16px] font-bold text-[#14532d] dark:text-white">Day streak</div>
              </div>
            </div>
          </div>
        </>
      )}
      <div className={s ? "mt-2.5" : ""}>
        <AnimatePresence mode="wait" initial={false}>
        {home.today.checkedIn ? (
          <motion.div key="done" layoutId="checkin-cta" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }} className="h-12 rounded-full bg-[#2fae68]/10 border border-[#2fae68]/25 text-[#1f8954] text-[15px] font-semibold flex w-full items-center justify-center gap-2">
            <Check className="w-5 h-5" strokeWidth={3} /> Checked in at {home.today.at ? fmtTime(home.today.at) : ''}
          </motion.div>
        ) : canScan ? (
          <motion.div key="scan" exit={{ opacity: 0, scaleX: 0.6 }} transition={{ duration: 0.25 }} className="relative">
            {/* breathing glow behind the button */}
            <motion.span aria-hidden className="absolute inset-0 rounded-full bg-[#2fae68]/45 blur-md" animate={{ scale: [1, 1.06, 1], opacity: [0.45, 0.9, 0.45] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }} />
            <motion.button
              type="button"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setRipple({ id: Date.now(), x: e.clientX - r.left, y: e.clientY - r.top });
                setTimeout(onScan, 260);
              }}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.96 }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'] }}
              transition={{ opacity: { duration: 0.3 }, y: { duration: 0.3 }, backgroundPosition: { duration: 5, repeat: Infinity, ease: 'easeInOut' } }}
              style={{ backgroundImage: 'linear-gradient(110deg, #1f8954, #2fae68, #34d399, #2fae68, #1f8954)', backgroundSize: '250% 100%' }}
              className="relative overflow-hidden w-full h-12 rounded-full text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2.5 shadow-[0_12px_24px_-12px_rgba(31,137,84,0.9)] cursor-pointer"
            >
              <QrCode className="w-5 h-5" />
              Scan to check in
              <motion.span aria-hidden animate={{ x: [0, 4, 0] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}>→</motion.span>
              {ripple && <motion.span key={ripple.id} aria-hidden className="absolute rounded-full bg-white/40 pointer-events-none" style={{ left: ripple.x - 10, top: ripple.y - 10, width: 20, height: 20 }} initial={{ scale: 0, opacity: 0.7 }} animate={{ scale: 18, opacity: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }} />}
            </motion.button>
          </motion.div>
        ) : (
          <p key="desk" className="m-0 py-2 text-center text-[13px] text-gyment-muted">Check in at the front desk when you arrive.</p>
        )}
        </AnimatePresence>
      </div>
    </section>
  );
}

/** This month: three white tiles, each with a tinted icon, a count-up number and a tiny visual. */
function Stats({ home }: { home: MemberHome }) {
  const m = home.membership;
  const left = m.daysLeft;
  const items = [
    { key: 'visits', icon: CalendarCheck, tint: 'bg-[#2fae68]/12 text-[#1f8954]', value: home.month.visits, suffix: '', label: 'Visits' },
    home.streak && { key: 'best', icon: Flame, tint: 'bg-orange-500/12 text-orange-500', value: home.streak.best, suffix: 'd', label: 'Best streak' },
    home.month.rank ? { key: 'rank', icon: Trophy, tint: 'bg-amber-500/12 text-amber-600', value: home.month.rank, suffix: '', prefix: '#', label: 'Rank' } : null,
    left !== null && { key: 'left', icon: Hourglass, tint: 'bg-sky-500/12 text-sky-600', value: left, suffix: '', label: 'Days left' },
  ].filter(Boolean).slice(0, 3) as { key: string; icon: React.ElementType; tint: string; value: number; suffix: string; prefix?: string; label: string }[];
  return (
    <section>
      <div className="flex items-baseline justify-between mb-2.5">
        <Title>This month</Title>
        <span className="text-[12.5px] text-gyment-muted">{new Date().toLocaleDateString('en-IN', { month: 'long', timeZone: 'Asia/Kolkata' })}</span>
      </div>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((x, i) => {
          const Icon = x.icon;
          return (
            <motion.div
              key={x.key}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 260, damping: 22 }}
              className="rounded-[22px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] p-3.5 shadow-[0_12px_26px_-22px_rgba(16,60,36,0.6)]"
            >
              <span className={`w-9 h-9 rounded-full flex items-center justify-center ${x.tint}`}><Icon className="w-4.5 h-4.5" /></span>
              <div className="mt-3 text-[26px] font-extrabold leading-none tabular-nums text-gyment-text">
                {x.prefix}<CountUp to={x.value} />{x.suffix && <span className="text-[14px] font-semibold text-gyment-muted ml-0.5">{x.suffix}</span>}
              </div>
              <div className="mt-1 text-[12px] text-gyment-muted">{x.label}</div>
              {x.key === 'left' && (
                <div className="mt-2.5 h-1 rounded-full bg-gyment-text/[0.07] overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${x.value <= 5 ? 'bg-amber-500' : 'bg-sky-500'}`}
                    initial={{ width: 0 }}
                    animate={{ width: [`0%`, `${Math.min(100, (x.value / 30) * 100 + 8)}%`, `${Math.min(100, (x.value / 30) * 100)}%`], opacity: x.value <= 5 ? [1, 0.5, 1] : 1 }}
                    transition={{ width: { duration: 1.2, delay: 0.3, times: [0, 0.7, 1] }, opacity: { duration: 1.4, repeat: Infinity, delay: 1.5 } }}
                  />
                </div>
              )}
              {x.key === 'visits' && (
                <div className="mt-2.5 flex gap-0.5">
                  {Array.from({ length: 8 }, (_, k) => (
                    <motion.span key={k} initial={{ scaleY: 0, scaleX: 0.2 }} animate={{ scaleY: 1, scaleX: 1 }} transition={{ delay: 0.35 + k * 0.07, type: 'spring', stiffness: 500, damping: 18 }} className={`flex-1 h-1 rounded-full origin-bottom ${k < Math.min(8, Math.ceil((x.value / 26) * 8)) ? 'bg-[#2fae68]' : 'bg-gyment-text/[0.07]'}`} />
                  ))}
                </div>
              )}
              {x.key === 'best' && (
                <div className="relative mt-2.5 h-1 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-transparent opacity-80 overflow-hidden">
                  <motion.span aria-hidden className="absolute inset-y-0 w-8 bg-white/90 blur-[2px]" initial={{ left: '-20%' }} animate={{ left: '110%' }} transition={{ duration: 1.1, delay: 0.6, ease: 'easeInOut' }} />
                </div>
              )}
              {x.key === 'rank' && <div className="mt-2.5 h-1 rounded-full bg-gradient-to-r from-amber-300 to-transparent" />}
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

/** Number that counts up from 0 once. */
function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!to) return;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 700);
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{to ? v : 0}</>;
}

/** Soft mint card with the plan; contact buttons only when something needs attention. */
function Membership({ home }: { home: MemberHome }) {
  const m = home.membership;
  const live = m.state === 'active' || m.state === 'ending';
  const label = { active: 'Active', ending: 'Ending soon', expired: 'Expired', frozen: 'On hold', none: 'No plan' }[m.state];
  const needsContact = m.state === 'expired' || m.state === 'frozen' || m.state === 'none' || m.due > 0;
  return (
    <section className="rounded-[24px] bg-[#e8f6ee] dark:bg-[#131d17] dark:ring-1 dark:ring-[#2fae68]/20 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-[#1f8954]">My membership</div>
          <div className="mt-1 text-[20px] font-bold text-gyment-text truncate">{m.planName ?? 'No active plan'}</div>
          <div className="mt-0.5 text-[13px] text-gyment-muted">
            {m.state === 'frozen' ? 'On hold' : m.endsOn ? `${m.state === 'expired' ? 'Ended' : 'Valid till'} ${fmtDay(m.endsOn, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Ask the front desk to start a plan'}
          </div>
        </div>
        <span className="relative shrink-0">
          {live && <motion.span aria-hidden className="absolute inset-0 rounded-full bg-[#2fae68]/40" animate={{ scale: [1, 1.35], opacity: [0.6, 0] }} transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1.5, ease: 'easeOut' }} />}
          <span className={`relative h-7 px-3 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 ${live ? 'bg-white text-[#1f8954]' : 'bg-white text-gyment-muted'}`}>
            {live && <span className="w-1.5 h-1.5 rounded-full bg-[#2fae68]" />}{label}
          </span>
        </span>
      </div>
      {m.due > 0 && (
        <div className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-red-600"><Wallet className="w-4 h-4" /> ₹{m.due.toLocaleString('en-IN')} to pay at the front desk</div>
      )}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-[12px] font-mono tracking-[0.14em] text-gyment-muted">{home.memberCode}</span>
        {needsContact && home.gym.phone ? (
          <span className="flex gap-2">
            <a href={waTo(home.gym.phone, `Hi, this is ${home.firstName} (${home.memberCode}).`)} target="_blank" rel="noreferrer" aria-label="WhatsApp the gym" className="w-10 h-10 rounded-full bg-white flex items-center justify-center"><WhatsAppIcon className="w-4.5 h-4.5" /></a>
            <a href={`tel:${home.gym.phone}`} aria-label="Call the gym" className="w-10 h-10 rounded-full bg-white !text-[#14532d] flex items-center justify-center"><Phone className="w-4 h-4" /></a>
          </span>
        ) : (
          <Link href="/member/plans" className="text-[13px] font-semibold !text-[#1f8954] inline-flex items-center gap-0.5">Plan history <motion.span initial={{ x: -4, opacity: 0 }} whileInView={{ x: [0, 4, 0], opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.2 }}><ChevronRight className="w-4 h-4" /></motion.span></Link>
        )}
      </div>
    </section>
  );
}

function HomeSkeleton() {
  const bone = 'bg-gyment-text/[0.06]';
  return (
    <div className="space-y-4 animate-pulse" aria-busy aria-label="Loading">
      {/* greeting + date */}
      <div>
        <div className={`h-8 w-3/4 rounded-xl ${bone}`} />
        <div className={`mt-2 h-4 w-44 rounded-lg ${bone}`} />
      </div>
      {/* week strip: day label + circle, today taller */}
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <div className={`h-3 w-7 rounded ${bone}`} />
            <div className={`w-10 h-10 rounded-full ${bone}`} />
          </div>
        ))}
      </div>
      {/* streak card: banner + scan button */}
      <div className="rounded-[28px] bg-white/70 dark:bg-white/[0.03] border border-gyment-text/[0.05] p-3">
        <div className={`h-52 rounded-[22px] ${bone} p-4 flex flex-col justify-between`}>
          <div className="w-14 h-14 rounded-full bg-gyment-text/[0.07]" />
          <div>
            <div className="h-12 w-16 rounded-xl bg-gyment-text/[0.07]" />
            <div className="mt-2 h-5 w-28 rounded-lg bg-gyment-text/[0.07]" />
          </div>
        </div>
        <div className={`mt-3 h-[52px] rounded-full ${bone}`} />
      </div>
      {/* this month: 3 tiles */}
      <div>
        <div className={`h-5 w-28 rounded-lg ${bone}`} />
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="rounded-[22px] bg-white/70 dark:bg-white/[0.03] border border-gyment-text/[0.05] p-3.5">
              <div className={`w-9 h-9 rounded-xl ${bone}`} />
              <div className={`mt-3 h-6 w-10 rounded-lg ${bone}`} />
              <div className={`mt-2 h-3.5 w-16 rounded ${bone}`} />
            </div>
          ))}
        </div>
      </div>
      {/* membership */}
      <div className={`h-32 rounded-[24px] ${bone}`} />
    </div>
  );
}

/** Sections fade and rise in as they scroll into view (once). */
function Reveal({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

/** 👋 waves twice when the page opens, then once every ~20 seconds (same as the gym dashboard). */
function WavingHand() {
  const [scope, run] = useAnimate();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const wave = [0, 18, -10, 16, -6, 0];
    const t0 = setTimeout(() => {
      if (scope.current) run(scope.current, { rotate: [...wave, 18, -10, 16, -6, 0] }, { duration: 1.6, ease: 'easeInOut' });
    }, 700);
    const t = setInterval(() => {
      if (scope.current) run(scope.current, { rotate: wave }, { duration: 0.9, ease: 'easeInOut' });
    }, 20_000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, [reduce, run, scope]);
  return (
    <motion.span ref={scope} className="inline-block origin-[70%_70%]" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5, type: 'spring', stiffness: 300, damping: 14 }}>
      👋
    </motion.span>
  );
}

/** Plan ends within 5 days → a calm amber reminder at the top. */
function ExpiryBanner({ home }: { home: MemberHome }) {
  const left = home.membership.daysLeft;
  if (left === null || left > 5 || !home.membership.endsOn || home.membership.state === 'frozen') return null;
  const when = left <= 1 ? 'today' : left === 2 ? 'tomorrow' : `in ${left} days`;
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 24 }}
      role="status"
      className="flex items-center gap-3 rounded-[20px] bg-amber-50 dark:bg-amber-500/10 ring-1 ring-amber-500/20 px-3.5 py-3"
    >
      <motion.span
        animate={{ rotate: [0, 180, 180, 360] }}
        transition={{ duration: 2.4, times: [0, 0.3, 0.7, 1], repeat: Infinity, repeatDelay: 1.5 }}
        className="w-10 h-10 shrink-0 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center"
      >
        <Hourglass className="w-5 h-5" />
      </motion.span>
      <div className="min-w-0">
        <div className="text-[14px] font-semibold text-amber-900 dark:text-amber-200">Your plan ends {when}</div>
        <div className="text-[12.5px] text-amber-800/80 dark:text-amber-200/70">
          {home.membership.planName ?? 'Membership'} · till {fmtDay(home.membership.endsOn, { day: 'numeric', month: 'short' })}. Renew at the front desk to keep your streak going.
        </div>
      </div>
    </motion.div>
  );
}
