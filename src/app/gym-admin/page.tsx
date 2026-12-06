'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarClock, CalendarPlus, QrCode, ScanLine, UserPlus, Users, UserX, Wallet, IndianRupee } from 'lucide-react';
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
  const money = can('payments');

  const actions = (
    <div className="flex items-center gap-2">
      {can('attendance_front_desk') && <Quick href="/gym-admin/attendance" icon={ScanLine} label="Check in a member" short="Check in" primary />}
      {can('member_management') && <Quick href="/gym-admin/members?add=1" icon={UserPlus} label="Add member" short="Member" />}
      {money && <Quick href="/gym-admin/payments?record=1" icon={IndianRupee} label="Record payment" short="Payment" />}
    </div>
  );

  return (
    <>
      <GymAdminTopbar title={first ? `${greetingFor()}, ${first}` : 'Dashboard'} subtitle={`${todayLabel()}${gymName ? ` · ${gymName}` : ''}`} actions={actions} />
      <motion.main variants={stagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-5">
        {!d ? (
          api.error ? <div className="g-card p-5 text-[13.5px] text-danger">{api.error.message}</div> : <DashSkeleton />
        ) : (
          <>
            {/* Today + money to collect */}
            <motion.div variants={fade} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <TodayHero d={d} money={money} />
              {money ? (
                <Link href="/gym-admin/payments" className="group g-card p-5 sm:p-6 flex flex-col !text-gyment-text hover:-translate-y-0.5 transition-transform">
                  <div className="flex items-center gap-2 text-[13.5px] font-semibold text-gyment-muted">
                    <span className="w-8 h-8 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-500 flex items-center justify-center"><Wallet className="w-4 h-4" /></span>
                    Money to collect
                  </div>
                  <div className="mt-4 text-[34px] font-bold tracking-tight tabular-nums">{fmtMoney(d.dues.amount)}</div>
                  <div className="text-[13.5px] text-gyment-muted">{d.dues.members ? `from ${d.dues.members} member${d.dues.members === 1 ? '' : 's'}` : 'Everyone is paid up 🎉'}</div>
                  <span className="mt-auto pt-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#1f8954]">
                    Collect now <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              ) : (
                <WeekCard week={d.week} />
              )}
            </motion.div>

            {/* Members at a glance */}
            <motion.div variants={fade} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <Tile icon={Users} tone="green" value={d.members.active} label="Active members" sub={`${d.members.total} in total`} href="/gym-admin/members" />
              <Tile icon={CalendarClock} tone="amber" value={d.members.endingSoon} label="Plans ending soon" sub={`In the next ${d.attention.reminderDays} days`} href="/gym-admin/members" />
              <Tile icon={CalendarPlus} tone="sky" value={d.month.newMembers} label="New this month" sub="Joined since the 1st" href="/gym-admin/members" />
              {money ? (
                <Tile icon={IndianRupee} tone="green" value={fmtMoney(d.month.collected)} label="Collected this month" sub={trend(d.month.collected, d.month.lastMonthSoFar)} href="/gym-admin/payments" />
              ) : (
                <Tile icon={UserX} tone="gray" value={d.attention.away.total} label="Not coming" sub={`${d.attention.awayDays}+ days away`} href="/gym-admin/attendance" />
              )}
            </motion.div>

                        {/* Today at the door + this week */}
            <motion.div variants={fade} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="g-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Who came in today</h2>
                    <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">{d.today.checkins ? `Latest ${Math.min(6, d.today.checkins)} of ${d.today.checkins}` : 'No one yet today'}</p>
                  </div>
                  <Link href="/gym-admin/attendance" className="text-[13px] font-semibold !text-[#1f8954] inline-flex items-center gap-1">See all <ArrowRight className="w-3.5 h-3.5" /></Link>
                </div>
                {d.today.recent.length ? (
                  <ul className="m-0 mt-3 p-0 list-none divide-y divide-gyment-text/[0.06]">
                    {d.today.recent.map((r) => (
                      <li key={r.id}>
                        <Link href={`/gym-admin/members/${r.memberId}`} className="py-2.5 flex items-center gap-3 !text-gyment-text hover:bg-gyment-text/[0.02] rounded-lg -mx-2 px-2">
                          <span className="w-9 h-9 rounded-full bg-[#2fae68]/12 text-[#1f8954] text-[12px] font-semibold flex items-center justify-center shrink-0">{initials(r.name)}</span>
                          <span className="flex-1 min-w-0 text-[14px] font-medium truncate">{r.name}</span>
                          {r.method === 'QR_CODE' && <QrCode className="w-3.5 h-3.5 text-gyment-muted" aria-label="Scanned QR" />}
                          <span className="text-[12.5px] text-gyment-muted tabular-nums">{time(r.at)}</span>
                        </Link>
                      </li>
                    ))}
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
                  more={{ href: '/gym-admin/members', label: 'See all in Members' }}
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
                    more={{ href: '/gym-admin/payments', label: 'See all in Payments' }}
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
                  more={{ href: '/gym-admin/attendance', label: 'See all in Check-in' }}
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
      className={`shrink-0 h-10 px-3 lg:px-4 rounded-2xl inline-flex items-center gap-2 text-[13.5px] font-semibold transition-all active:scale-[0.98] ${
        primary ? 'bg-[#1f8954] hover:bg-[#1a7547] !text-white shadow-[0_8px_20px_-10px_rgba(31,137,84,0.8)]' : 'g-card !text-gyment-text hover:-translate-y-0.5'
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
    <Link href={href} className="g-card p-4 sm:p-5 !text-gyment-text hover:-translate-y-0.5 transition-transform">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${TONE[tone]}`}><Icon className="w-[18px] h-[18px]" /></span>
      <div className="mt-3 text-[24px] sm:text-[26px] font-bold tracking-tight tabular-nums leading-none">{value}</div>
      <div className="mt-1.5 text-[13.5px] font-medium">{label}</div>
      <div className="text-[12px] text-gyment-muted truncate">{sub}</div>
    </Link>
  );
}

function TodayHero({ d, money }: { d: GymDashboard; money: boolean }) {
  const diff = d.today.checkins - d.today.yesterday;
  const methods = Object.entries(d.today.byMethod).filter(([, v]) => v > 0);
  return (
    <section className="lg:col-span-2 relative overflow-hidden rounded-3xl text-white p-5 sm:p-7 bg-[linear-gradient(135deg,#17744a_0%,#1f8954_45%,#2fae68_100%)] shadow-[0_18px_40px_-20px_rgba(31,137,84,0.8)]">
      <span aria-hidden className="absolute -right-20 -top-24 w-72 h-72 rounded-full bg-white/[0.08]" />
      <span aria-hidden className="absolute right-40 -bottom-28 w-56 h-56 rounded-full bg-white/[0.05]" />
      <div className="relative text-[13px] font-semibold text-white/80 inline-flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-[#9ff0c1] animate-pulse" /> Today
      </div>
      <div className={`relative mt-4 grid gap-4 sm:gap-6 ${money ? 'grid-cols-2' : ''}`}>
        {money && (
          <div>
            <div className="text-[13.5px] text-white/75">Money received</div>
            <div className="mt-1 text-[28px] sm:text-[46px] font-bold tracking-tight tabular-nums leading-none">{fmtMoney(d.today.collected)}</div>
            <div className="mt-2 text-[13px] text-white/75">{d.today.payments ? `${d.today.payments} payment${d.today.payments === 1 ? '' : 's'}` : 'No payments yet'}</div>
            {methods.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {methods.map(([k, v]) => (
                  <span key={k} className="h-7 px-2.5 rounded-full bg-white/15 text-[12.5px] inline-flex items-center gap-1">
                    {METHOD[k]} <b className="font-semibold tabular-nums">{fmtMoney(v)}</b>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        <div className={money ? 'pl-4 sm:pl-6 border-l border-white/15' : ''}>
          <div className="text-[13.5px] text-white/75">Members came in</div>
          <div className="mt-1 text-[28px] sm:text-[46px] font-bold tracking-tight tabular-nums leading-none">{d.today.checkins}</div>
          <div className="mt-2 text-[13px] text-white/75">
            {diff === 0 ? 'Same as yesterday by now' : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than yesterday by now`}
          </div>
          {d.today.busiestHour && <div className="mt-3 h-7 px-2.5 rounded-full bg-white/15 text-[12.5px] inline-flex items-center">Busiest: {d.today.busiestHour}</div>}
        </div>
      </div>
    </section>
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

const Bone = ({ className = '' }: { className?: string }) => <span className={`block rounded-xl bg-gyment-text/[0.07] animate-pulse ${className}`} />;

function DashSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-3xl p-7 bg-[#2fae68]/[0.14] space-y-4"><Bone className="h-4 w-20" /><Bone className="h-12 w-48" /><Bone className="h-4 w-32" /></div>
        <div className="g-card p-6 space-y-4"><Bone className="h-5 w-36" /><Bone className="h-10 w-32" /><Bone className="h-4 w-28" /></div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="g-card p-5 space-y-3"><Bone className="h-9 w-9" /><Bone className="h-7 w-16" /><Bone className="h-3.5 w-24" /></div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="g-card p-5 space-y-3"><Bone className="h-5 w-36" />{[0, 1, 2].map((j) => <Bone key={j} className="h-10 w-full" />)}</div>
        ))}
      </div>
    </div>
  );
}
