'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { animate, AnimatePresence, motion, useAnimate, useReducedMotion } from 'framer-motion';
import { useLiveEvents } from '@/hooks/useLiveEvents';
import HeroBackdrop from '@/components/gym-admin/dashboard/HeroBackdrop';
import { GetStarted } from '@/components/gym-admin/dashboard/GetStarted';
import { ArrowRight, CalendarClock, CalendarPlus, QrCode, ScanLine, UserPlus, Users, UserX, Wallet, IndianRupee } from 'lucide-react';
import { InstallAppCard } from '@/components/pwa/InstallAppCard';
import { RowsSkeleton } from '@/components/gym-admin/shared/Skeletons';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { ActionList } from '@/components/gym-admin/analytics/AnalyticsBlocks';
import { greetingFor, todayLabel } from '@/components/shared/DashboardKit';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useApi } from '@/hooks/useApi';
import { useGymPayInfo } from '@/hooks/useGymPayInfo';
import { dashboardApi } from '@/lib/api/gymadmin/dashboard.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { fmtDate, fmtMoney } from '@/lib/formatters';
import { duesReminder, missYouReminder, renewalReminder } from '@/lib/share/memberMessages';
import type { GymDashboard } from '@/types/gymDashboard';
import type { GymLiveEvent } from '@/types/realtime';

const noop = () => () => {};
const fade = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const METHOD: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank' };
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');

/** Owner's home screen: today's money and visits, what to do now, and this week. */
export default function GymAdminDashboardPage() {
  const { gymName, hasFeature, planLoaded } = useGymAdmin();
  const api = useApi(() => dashboardApi.getDashboard(), []);
  const d = api.data;
  const pay = useGymPayInfo();
  const first = useSyncExternalStore(noop, () => (tokenStorage.getUser<{ name?: string }>()?.name ?? '').split(' ')[0], () => '');
  const can = (k: Parameters<typeof hasFeature>[0]) => !planLoaded || hasFeature(k);
  const money = can('payments') && (d ? d.money : true);

  // live: SSE says "someone checked in" → mark it fresh, then quietly refetch (no skeleton flash)
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const refetchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { setData } = api;
  const onLive = useCallback((e: GymLiveEvent) => {
    if (e.type === 'checkin') setFresh((s) => new Set(s).add(e.id));
    clearTimeout(refetchTimer.current);
    refetchTimer.current = setTimeout(() => {
      dashboardApi.getDashboard().then((r) => {
        if (!r?.data) return;
        // anyone who arrived while the tab was in the background also slides in
        setData((old) => {
          const seen = new Set(old?.today.recent.map((x) => x.id) ?? []);
          const added = r.data.today.recent.filter((x) => !seen.has(x.id)).map((x) => x.id);
          if (added.length) setFresh((s) => { const n = new Set(s); added.forEach((id) => n.add(id)); return n; });
          return r.data;
        });
      }).catch(() => {});
    }, e.type === 'resync' ? 0 : 400);
  }, [setData]);
  useEffect(() => () => clearTimeout(refetchTimer.current), []);
  useLiveEvents('/api/v1/gymadmin/dashboard/stream', onLive, Boolean(d));

  const actions = (
    <div className="flex items-center gap-2">
      {/* {can('attendance_front_desk') && <Quick href="/attendance" icon={ScanLine} label="Check in a member" short="Check in" primary />} */}
      {can('member_management') && <Quick href="/members?add=1" icon={UserPlus} label="Add member" short="Member" primary />}
      {money && <Quick href="/payments?record=1" icon={IndianRupee} label="Record payment" short="Payment" primary />}
    </div>
  );

  return (
    <>
      <GymAdminTopbar title={first ? <>{greetingFor()}, {first} <WavingHand /></> : 'Dashboard'} subtitle={`${todayLabel()}${gymName ? ` · ${gymName}` : ''}`} actions={actions} fab={[...(can('attendance_front_desk') ? [{ icon: ScanLine, label: 'Check in a member', href: '/attendance' }] : []), ...(can('member_management') ? [{ icon: UserPlus, label: 'Add member', href: '/members?add=1' }] : []), ...(money ? [{ icon: IndianRupee, label: 'Record payment', href: '/payments?record=1' }] : [])]} />
      <motion.main variants={stagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-5">
        {!d ? (
          api.error ? <div className="g-card p-5 text-[13.5px] text-danger">{api.error.message}</div> : <DashSkeleton />
        ) : (
          <>
            <div className="lg:hidden"><InstallAppCard /></div>
            {d.setup && <motion.div variants={fade}><GetStarted setup={d.setup} /></motion.div>}
            {/* Today + money to collect */}
            <motion.div variants={fade} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <TodayHero d={d} money={money} />
              {money ? (
                <Link href="/payments" className="group relative overflow-hidden g-card p-5 sm:p-6 flex flex-col !text-gyment-text hover:-translate-y-0.5 transition-transform">
                  <div className="flex items-center gap-2 text-[13.5px] font-semibold text-gyment-muted">
                    <span className="relative w-8 h-8 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-500 flex items-center justify-center">{d.dues.amount > 0 && <span className="absolute -right-0.5 -top-0.5 w-2 h-2 rounded-full bg-red-500"><span className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-60 motion-reduce:hidden" /></span>}<Wallet className="relative w-4 h-4" /></span>
                    Money to collect
                  </div>
                  <div className="mt-4 text-[34px] font-bold tracking-tight tabular-nums"><CountUp to={d.dues.amount} money /></div>
                  <div className="text-[13.5px] text-gyment-muted">{d.dues.members ? `from ${d.dues.members} member${d.dues.members === 1 ? '' : 's'}` : 'Everyone is paid up 🎉'}</div>
                  <motion.img
                    src="/money-to-collect.avif"
                    alt=""
                    aria-hidden
                    initial={{ opacity: 0, y: 16, scale: 0.9 }}
                    animate={{ opacity: 0.9, y: [0, -6, 0], scale: 1 }}
                    transition={{ opacity: { duration: 0.4, delay: 0.3 }, scale: { duration: 0.4, delay: 0.3 }, y: { duration: 4, repeat: Infinity, ease: 'easeInOut' } }}
                    className="pointer-events-none absolute right-3 bottom-3 w-[120px] sm:w-[140px] h-auto object-contain group-hover:scale-105 transition-transform"
                  />
                  <span className="mt-auto pt-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#1f8954]">
                    Collect now <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              ) : (
                <WeekCard week={d.week} />
              )}
            </motion.div>

            {/* Members at a glance */}
            {/* <motion.div variants={fade} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <Tile icon={Users} tone="green" value={<CountUp to={d.members.active} />} label="Active members" sub={`${d.members.total} in total`} href="/members" />
              <Tile icon={CalendarClock} tone="amber" value={<CountUp to={d.members.endingSoon} />} label="Plans ending soon" sub={`In the next ${d.attention.reminderDays} days`} href="/members" />
              <Tile icon={CalendarPlus} tone="sky" value={<CountUp to={d.month.newMembers} />} label="New this month" sub="Joined since the 1st" href="/members" />
              {money ? (
                <Tile icon={IndianRupee} tone="green" value={<CountUp to={d.month.collected} money />} label="Collected this month" sub={trend(d.month.collected, d.month.lastMonthSoFar)} href="/payments" />
              ) : (
                <Tile icon={UserX} tone="gray" value={<CountUp to={d.attention.away.total} />} label="Not coming" sub={`${d.attention.awayDays}+ days away`} href="/attendance" />
              )}
            </motion.div> */}

                        {/* Today at the door + this week */}
            <motion.div variants={fade} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="g-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Who came in today</h2>
                    <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">{d.today.checkins ? `Latest ${Math.min(6, d.today.checkins)} of ${d.today.checkins}` : 'No one yet today'}</p>
                  </div>
                  <Link href="/attendance" className="text-[13px] font-semibold !text-[#1f8954] inline-flex items-center gap-1">See all <ArrowRight className="w-3.5 h-3.5" /></Link>
                </div>
                {d.today.recent.length ? (
                  <ul className="m-0 mt-3 p-0 list-none divide-y divide-gyment-text/[0.06]">
                    <AnimatePresence initial={false}>
                    {d.today.recent.map((r, i) => (
                      <motion.li
                        key={r.id}
                        layout
                        className="rounded-lg"
                        initial={fresh.has(r.id) ? { opacity: 0, y: -16, scale: 0.97, backgroundColor: 'rgba(47,174,104,0.22)' } : { opacity: 0, x: -10 }}
                        animate={fresh.has(r.id) ? { opacity: 1, y: 0, scale: 1, backgroundColor: 'rgba(47,174,104,0)' } : { opacity: 1, x: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={fresh.has(r.id) ? { type: 'spring', stiffness: 420, damping: 30, backgroundColor: { duration: 2.4, delay: 0.5, ease: 'easeOut' } } : { delay: 0.35 + i * 0.06 }}
                      >
                        <Link href={`/members/${r.memberId}`} className="py-2.5 flex items-center gap-3 !text-gyment-text hover:bg-gyment-text/[0.02] rounded-lg -mx-2 px-2">
                          <span className="w-9 h-9 rounded-full bg-[#2fae68]/12 text-[#1f8954] text-[12px] font-semibold flex items-center justify-center shrink-0">{initials(r.name)}</span>
                          <span className="flex-1 min-w-0 text-[14px] font-medium truncate">{r.name}</span>
                          {r.method === 'QR_CODE' && <QrCode className="w-3.5 h-3.5 text-gyment-muted" aria-label="Scanned QR" />}
                          <span className="text-[12.5px] text-gyment-muted tabular-nums">{time(r.at)}</span>
                        </Link>
                      </motion.li>
                    ))}
                    </AnimatePresence>
                  </ul>
                ) : (
                  <div className="mt-6 mb-4 text-center text-[13.5px] text-gyment-muted">Check-ins will show up here as members arrive.</div>
                )}
              </section>
              {money ? <WeekCard week={d.week} /> : <div className="hidden lg:block" />}
            </motion.div>

            {/* To do */}
            <motion.section variants={fade}>
              <h2 className="m-0 text-[17px] mb-3 font-semibold text-gyment-text">Needs your attention</h2>
              <div className={`grid grid-cols-1 ${money ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-4`}>
                <ActionList
                  title={d.attention.reminderDays === 7 ? 'Plan ends this week' : `Plan ends in ${d.attention.reminderDays} days`}
                  icon={CalendarClock}
                  tone="amber"
                  total={d.attention.endingSoon.total}
                  people={d.attention.endingSoon.people}
                  detail={(p) => `${p.plan} · ends ${p.endDate ? fmtDate(p.endDate) : '—'}`}
                  empty="No plans ending soon."
                  more={{ href: '/members', label: 'See all in Members' }}
                  message={(p) => renewalReminder(gymName, p)}
                />
                {money && (
                  <ActionList
                    title="Pending payments"
                    icon={Wallet}
                    tone="red"
                    total={d.attention.owes.total}
                    people={d.attention.owes.people}
                    detail={(p) => (
                      <>
                        <span className="text-danger font-semibold">{fmtMoney(p.amount ?? 0)}</span> · {p.plan}
                      </>
                    )}
                    empty="Everyone is paid up."
                    more={{ href: '/payments', label: 'See all in Payments' }}
                    message={(p) => duesReminder(gymName, p, pay.upiId)}
                  />
                )}
                <ActionList
                  title={`Not coming (${d.attention.awayDays}+ days)`}
                  icon={UserX}
                  tone="gray"
                  total={d.attention.away.total}
                  people={d.attention.away.people}
                  detail={(p) => (p.lastVisit ? `Last came ${fmtDate(p.lastVisit)}` : 'Hasn’t come yet')}
                  empty="Everyone has been coming."
                  more={{ href: '/attendance', label: 'See all in Check-in' }}
                  message={(p) => missYouReminder(gymName, p)}
                />
              </div>
            </motion.section>
          </>
        )}
      </motion.main>
    </>
  );
}

/** Number that counts up from 0 when shown. */
function CountUp({ to, money }: { to: number; money?: boolean }) {
  const [v, setV] = React.useState(0);
  React.useEffect(() => {
    const c = animate(0, to, { duration: 1, ease: [0.22, 1, 0.36, 1], onUpdate: setV });
    return () => c.stop();
  }, [to]);
  const n = Math.round(v);
  return <>{money ? fmtMoney(n) : n.toLocaleString('en-IN')}</>;
}

function trend(now: number, before: number) {
  if (!before) return now ? 'First payments this month' : 'Nothing yet';
  const pct = Math.round(((now - before) / before) * 100);
  return pct === 0 ? 'Same as last month' : `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs last month`;
}

function Quick({ href, icon: Icon, label, short, primary }: { href: string; icon: React.ElementType; label: string; short: string; primary?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`shrink-0 h-10 px-3 lg:px-4 rounded-full inline-flex items-center gap-2 text-[13.5px] font-semibold transition-all active:scale-[0.98] ${
        primary ? 'bg-primary hover:bg-primary-dark !text-white shadow-[0_6px_16px_rgba(47,174,104,0.25)]' : 'g-glass border !text-gyment-text hover:border-primary/40'
      }`}
    >
      <Icon className="w-4 h-4" />
      <span className="hidden xl:inline">{label}</span>
      <span className="hidden sm:inline xl:hidden">{short}</span>
    </Link>
  );
}

const TONE: Record<string, string> = {
  green: 'bg-[#2fae68]/12 text-[#1f8954]',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10',
  sky: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10',
  gray: 'bg-gyment-text/[0.05] text-gyment-muted',
};

function Tile({ icon: Icon, tone, value, label, sub, href }: { icon: React.ElementType; tone: string; value: React.ReactNode; label: string; sub: string; href: string }) {
  return (
    <motion.div whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }} transition={{ type: 'spring', stiffness: 380, damping: 24 }}>
    <Link href={href} className="group block h-full g-card p-4 sm:p-5 !text-gyment-text hover:shadow-[0_14px_30px_-18px_rgba(31,137,84,0.45)] transition-shadow">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${TONE[tone]} group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-300`}><Icon className="w-[18px] h-[18px]" /></span>
      <div className="mt-3 text-[24px] sm:text-[26px] font-bold tracking-tight tabular-nums leading-none">{value}</div>
      <div className="mt-1.5 text-[13.5px] font-medium">{label}</div>
      <div className="text-[12px] text-gyment-muted truncate">{sub}</div>
    </Link>
    </motion.div>
  );
}

function TodayHero({ d, money }: { d: GymDashboard; money: boolean }) {
  const diff = d.today.checkins - d.today.yesterday;
  const methods = Object.entries(d.today.byMethod).filter(([, v]) => v > 0);
  const pill = 'h-8 px-3 rounded-full bg-white/85 dark:bg-white/10 backdrop-blur-sm shadow-[0_2px_8px_-4px_rgba(16,60,35,0.25)] text-[12.5px] font-medium text-gyment-text inline-flex items-center gap-1.5';
  return (
    <motion.section
      className="lg:col-span-2 relative overflow-hidden rounded-3xl p-5 sm:p-7 bg-[#fbfdfb] dark:bg-[#0d2419] border border-[#2fae68]/12 shadow-[0_18px_40px_-26px_rgba(31,137,84,0.5)]">
      {/* photo backdrop + a soft wash so the numbers stay readable */}
      <HeroBackdrop />
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/85 via-white/55 to-white/10 dark:from-[#0d2419]/90 dark:via-[#0d2419]/65 dark:to-[#0d2419]/20" />


      <div className={`relative mt-5 grid gap-4 sm:gap-6 sm:max-w-[58%] lg:max-w-[52%] ${money ? 'grid-cols-2' : ''}`}>
        {money && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <div className="text-[13.5px] text-[#123d28] font-medium dark:text-white/70">Money received</div>
            <div className="mt-1 text-[28px] sm:text-[46px] font-bold tracking-tight tabular-nums leading-none text-[#06291a] dark:text-white"><CountUp to={d.today.collected} money /></div>
            <div className="mt-2 text-[13px] text-[#123d28] font-medium dark:text-white/70">{d.today.payments ? `${d.today.payments} payment${d.today.payments === 1 ? '' : 's'}` : 'No payments yet'}</div>
            {methods.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {methods.map(([k, v]) => (
                  <span key={k} className={pill}>
                    {METHOD[k]} <b className="font-semibold tabular-nums">{fmtMoney(v)}</b>
                  </span>
                ))}
              </div>
            )}
          </motion.div>
        )}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }} className={money ? 'pl-4 sm:pl-6 border-l border-[#1f8954]/15 dark:border-white/10' : ''}>
          <div className="text-[13.5px] text-[#123d28] font-medium dark:text-white/70">Members came in</div>
          <div className="mt-1 text-[28px] sm:text-[46px] font-bold tracking-tight tabular-nums leading-none text-[#06291a] dark:text-white"><RollNumber value={d.today.checkins} /></div>
          <Link href="/attendance" className="btn-shine relative overflow-hidden mt-3 h-9 px-3.5 sm:px-4 whitespace-nowrap rounded-full bg-primary hover:bg-primary-dark !text-white shadow-[0_6px_16px_rgba(47,174,104,0.25)] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors">
            <ScanLine className="w-3.5 h-3.5" /> <span className="sm:hidden">Check-in</span><span className="hidden sm:inline">Open check-in</span>
          </Link>
        </motion.div>
      </div>
    </motion.section>
  );
}

function WeekCard({ week }: { week: GymDashboard['week'] }) {
  const max = Math.max(1, ...week.map((w) => w.count));
  const total = week.reduce((a, w) => a + w.count, 0);
  return (
    <section className="g-card p-5 sm:p-6 flex flex-col">
      <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Visits this week</h2>
      <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">{total} check-ins in the last 7 days · about {Math.round(total / 7)} a day</p>
      <div className="mt-5 flex-1 min-h-[150px] flex items-end gap-2 sm:gap-3">
        {week.map((w, i) => {
          const isToday = i === week.length - 1;
          return (
            <div key={w.date} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5">
              <span className="text-[11.5px] font-semibold tabular-nums text-gyment-muted">{w.count}</span>
              <motion.span
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(4, (w.count / max) * 100)}%` }}
                transition={{ duration: 0.5, delay: i * 0.04 }}
                className={`w-full max-w-[38px] rounded-lg ${isToday ? 'bg-[#1f8954]' : 'bg-[#2fae68]/35'}`}
              />
              <span className={`text-[11.5px] ${isToday ? 'font-semibold text-gyment-text' : 'text-gyment-muted'}`}>{isToday ? 'Today' : w.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const Bone = ({ className = "", style }: { className?: string; style?: React.CSSProperties }) => <span className={`g-bone ${className}`} style={style} />;

function DashSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-3xl p-5 sm:p-7 bg-[#2fae68]/[0.10] border border-[#2fae68]/10">
          <div className="flex justify-between"><Bone className="h-8 w-20 !rounded-full" /><Bone className="h-8 w-36 !rounded-full" /></div>
          <div className="mt-5 grid grid-cols-2 gap-6">
            {[0, 1].map((i) => <div key={i} className="space-y-3"><Bone className="h-3.5 w-28" /><Bone className="h-11 w-40 max-w-full" /><Bone className="h-3.5 w-24" /><Bone className="h-8 w-28 !rounded-full" /></div>)}
          </div>
        </div>
        <div className="g-card p-5 sm:p-6 space-y-4"><div className="flex items-center gap-2"><Bone className="w-8 h-8 !rounded-xl" /><Bone className="h-4 w-28" /></div><Bone className="h-9 w-36" /><Bone className="h-3.5 w-28" /><Bone className="mt-6 h-4 w-24" /></div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="g-card p-5 sm:p-6"><Bone className="h-5 w-40" /><Bone className="mt-2 h-3.5 w-24" /><div className="mt-3"><RowsSkeleton rows={4} padded={false} /></div></div>
        <div className="g-card p-5 sm:p-6"><Bone className="h-5 w-36" /><Bone className="mt-2 h-3.5 w-56" /><div className="mt-6 h-[170px] flex items-end gap-3">{[45, 70, 80, 72, 72, 90, 55].map((h, i) => <Bone key={i} className="flex-1 !rounded-lg" style={{ height: `${h}%` } as React.CSSProperties} />)}</div></div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => <div key={i} className="g-card p-4 space-y-3"><Bone className="h-5 w-36" />{[0, 1].map((j) => <Bone key={j} className="h-14 w-full !rounded-xl" />)}</div>)}
      </div>
    </div>
  );
}

/** 👋 waves twice on load, then once every ~20 seconds. Still if the device asks for less motion. */
function WavingHand() {
  const [scope, run] = useAnimate();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const wave = [0, 18, -10, 16, -6, 0];
    let alive = true;
    const t0 = setTimeout(async () => {
      if (!alive || !scope.current) return;
      await run(scope.current, { rotate: [...wave, 18, -10, 16, -6, 0] }, { duration: 1.6, ease: 'easeInOut' });
    }, 500);
    const t = setInterval(() => { if (scope.current) run(scope.current, { rotate: wave }, { duration: 0.9, ease: 'easeInOut' }); }, 20_000);
    return () => { alive = false; clearTimeout(t0); clearInterval(t); };
  }, [reduce, run, scope]);
  return <motion.span ref={scope} className="inline-block origin-[70%_70%]" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }}>👋</motion.span>;
}

/** Number that rolls like an odometer when it changes: old value slides up and out, new one rises from below. */
function RollNumber({ value }: { value: number }) {
  return (
    <span className="relative inline-flex overflow-hidden align-bottom py-[0.08em] -my-[0.08em]">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          className="inline-block"
          initial={{ y: '100%', opacity: 0, filter: 'blur(4px)' }}
          animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: '-100%', opacity: 0, filter: 'blur(4px)' }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
