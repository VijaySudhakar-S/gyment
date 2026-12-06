'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { animate, motion } from 'framer-motion';
import { ArrowRight, CalendarClock, Dumbbell, IndianRupee, ScanLine, UserPlus, Wallet } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { greetingFor, todayLabel } from '@/components/shared/DashboardKit';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useApi } from '@/hooks/useApi';
import { useGymPayInfo } from '@/hooks/useGymPayInfo';
import { dashboardApi } from '@/lib/api/gymadmin/dashboard.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { fmtDate, fmtMoney } from '@/lib/formatters';
import { duesReminder, renewalReminder, waLink } from '@/lib/share/memberMessages';
import type { AttentionPerson } from '@/types/analyticsGym';
import type { GymDashboard } from '@/types/gymDashboard';

const noop = () => () => {};
const fade = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const } } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } };
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Owner's home: three simple answers for today, who to call, and who came in. */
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
      {can('attendance_front_desk') && <Action href="/gym-admin/attendance" icon={ScanLine} label="Check in" primary />}
      {can('member_management') && <Action href="/gym-admin/members?add=1" icon={UserPlus} label="Member" />}
      {money && <Action href="/gym-admin/payments?record=1" icon={IndianRupee} label="Payment" />}
    </div>
  );

  return (
    <>
      <GymAdminTopbar title={first ? `${greetingFor()}, ${first}` : 'Dashboard'} subtitle={`${todayLabel()}${gymName ? ` · ${gymName}` : ''}`} actions={actions} />
      <main className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12">
        {!d ? (
          api.error ? <div className="g-card p-5 text-[13.5px] text-danger">{api.error.message}</div> : <Skeleton />
        ) : (
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-6">
            {/* Three answers */}
            <div className={`grid grid-cols-1 ${money ? 'sm:grid-cols-3' : 'sm:grid-cols-1 max-w-md'} gap-4`}>
              {money && (
                <BigCard tint="green" icon={Wallet} title="Today’s money" value={<CountUp to={d.today.collected} money />} line={d.today.payments ? `${d.today.payments} payment${d.today.payments === 1 ? '' : 's'} received` : 'No payments yet today'} href="/gym-admin/payments" button="See payments" />
              )}
              <BigCard tint="blue" icon={Dumbbell} title="Came today" value={<><CountUp to={d.today.checkins} /> <span className="text-[18px] font-medium text-gyment-muted">members</span></>} line={d.today.checkins ? 'checked in so far today' : 'No one has checked in yet'} href="/gym-admin/attendance" button="See check-ins" />
              {money && (
                <BigCard tint="orange" icon={CalendarClock} title="Pending money" value={<CountUp to={d.dues.amount} money />} line={d.dues.members ? `${d.dues.members} member${d.dues.members === 1 ? '' : 's'} still have to pay` : 'Everyone has paid 🎉'} href="/gym-admin/payments" button="Collect" />
              )}
            </div>

            <CallList d={d} money={money} gymName={gymName} upi={pay.upiId} />
            <CameToday d={d} />
          </motion.div>
        )}
      </main>
    </>
  );
}

function Action({ href, icon: Icon, label, primary }: { href: string; icon: React.ElementType; label: string; primary?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`h-10 px-3 sm:px-4 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold transition-all active:scale-95 ${
        primary ? 'bg-[#1f8954] hover:bg-[#1a7547] !text-white shadow-[0_8px_18px_-10px_rgba(31,137,84,0.9)]' : 'bg-white/80 dark:bg-white/[0.06] border border-gyment-text/[0.08] !text-gyment-text hover:bg-white'
      }`}
    >
      <Icon className="w-4 h-4" />
      <span className="hidden sm:inline">{primary ? label : `+ ${label}`}</span>
    </Link>
  );
}

/** Number that counts up from 0. */
function CountUp({ to, money }: { to: number; money?: boolean }) {
  const [v, setV] = React.useState(0);
  React.useEffect(() => {
    const c = animate(0, to, { duration: 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: setV });
    return () => c.stop();
  }, [to]);
  const n = Math.round(v);
  return <>{money ? fmtMoney(n) : n.toLocaleString('en-IN')}</>;
}

const TINT = {
  green: { dot: 'bg-[#2fae68]', value: '' },
  blue: { dot: 'bg-sky-500', value: '' },
  orange: { dot: 'bg-orange-500', value: 'text-orange-600' },
};

/** Quiet white card: small label, one big number, one plain line, round arrow. */
function BigCard({ tint, title, value, line, href }: { tint: keyof typeof TINT; icon?: React.ElementType; title: string; value: React.ReactNode; line: string; href: string; button?: string }) {
  const t = TINT[tint];
  return (
    <motion.div variants={fade} whileHover={{ y: -3 }} transition={{ type: 'spring', stiffness: 350, damping: 26 }}>
      <Link href={href} className="group relative block h-full rounded-[28px] p-6 sm:p-7 bg-white dark:bg-white/[0.04] border border-gyment-text/[0.05] shadow-[0_1px_2px_rgba(16,24,20,0.04),0_18px_40px_-28px_rgba(16,24,20,0.25)] !text-gyment-text overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-[13.5px] font-medium text-gyment-muted">
            <span className={`w-2 h-2 rounded-full ${t.dot}`} /> {title}
          </span>
          <span className="w-9 h-9 rounded-full border border-gyment-text/[0.08] flex items-center justify-center text-gyment-muted group-hover:bg-[#1f8954] group-hover:border-[#1f8954] group-hover:text-white transition-colors duration-300">
            <ArrowRight className="w-4 h-4 -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
          </span>
        </div>
        <div className={`mt-8 text-[40px] sm:text-[44px] font-semibold tracking-[-0.035em] tabular-nums leading-none ${t.value}`}>{value}</div>
        <div className="mt-3 text-[14px] text-gyment-muted">{line}</div>
      </Link>
    </motion.div>
  );
}

type Row = { p: AttentionPerson; kind: 'ends' | 'owes' };

/** One list of people to message today: plans ending first, then money owed. */
function CallList({ d, money, gymName, upi }: { d: GymDashboard; money: boolean; gymName: string; upi: string }) {
  const rows: Row[] = [...d.attention.endingSoon.people.map((p) => ({ p, kind: 'ends' as const })), ...(money ? d.attention.owes.people.map((p) => ({ p, kind: 'owes' as const })) : [])];
  const seen = new Set<string>();
  const list = rows.filter((r) => (seen.has(r.p.id) ? false : (seen.add(r.p.id), true))).slice(0, 6);
  const total = d.attention.endingSoon.total + (money ? d.attention.owes.total : 0);
  return (
    <motion.section variants={fade} className="rounded-[28px] p-6 sm:p-7 bg-white dark:bg-white/[0.04] border border-gyment-text/[0.05] shadow-[0_1px_2px_rgba(16,24,20,0.04),0_18px_40px_-28px_rgba(16,24,20,0.25)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[18px] font-semibold tracking-[-0.01em] text-gyment-text">Call these people today</h2>
          <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">Tap WhatsApp — the message is already written for you.</p>
        </div>
        {total > list.length && <Link href="/gym-admin/members" className="text-[13px] font-semibold !text-[#1f8954] inline-flex items-center gap-1 shrink-0">See all <ArrowRight className="w-3.5 h-3.5" /></Link>}
      </div>
      {list.length ? (
        <ul className="m-0 mt-4 p-0 list-none divide-y divide-gyment-text/[0.06]">
          {list.map(({ p, kind }, i) => (
            <motion.li key={p.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.05 }} className="py-3 flex items-center gap-3">
              <Link href={`/gym-admin/members/${p.id}`} className="flex-1 min-w-0 flex items-center gap-3 !text-gyment-text">
                <span className="w-10 h-10 rounded-full bg-gyment-text/[0.05] text-[12.5px] font-semibold text-gyment-text flex items-center justify-center shrink-0">{p.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')}</span>
                <span className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                  <span className="block text-[14.5px] font-medium truncate sm:w-48">{p.name}</span>
                  <span className={`mt-0.5 sm:mt-0 h-6 px-2.5 rounded-full text-[12px] font-medium inline-flex items-center ${kind === 'owes' ? 'bg-orange-50 text-orange-700 dark:bg-orange-500/10' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10'}`}>
                    {kind === 'owes' ? `Owes ${fmtMoney(p.amount ?? 0)}` : `Plan ends ${p.endDate ? fmtDate(p.endDate) : 'soon'}`}
                  </span>
                </span>
              </Link>
              <a
                href={waLink(p.phone, kind === 'owes' ? duesReminder(gymName, p, upi) : renewalReminder(gymName, p))}
                target="_blank"
                rel="noreferrer"
                className="h-10 px-4 rounded-full border border-gyment-text/[0.08] hover:border-[#25D366] hover:bg-[#25D366]/[0.06] !text-gyment-text text-[13px] font-semibold inline-flex items-center gap-2 shrink-0 transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4" /> <span className="hidden sm:inline">Message</span>
              </a>
            </motion.li>
          ))}
        </ul>
      ) : (
        <div className="mt-6 mb-2 text-center text-[14px] text-gyment-muted">Nobody to call today. All good! 👍</div>
      )}
    </motion.section>
  );
}

function CameToday({ d }: { d: GymDashboard }) {
  return (
    <motion.section variants={fade} className="rounded-[28px] p-6 sm:p-7 bg-white dark:bg-white/[0.04] border border-gyment-text/[0.05] shadow-[0_1px_2px_rgba(16,24,20,0.04),0_18px_40px_-28px_rgba(16,24,20,0.25)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[18px] font-semibold tracking-[-0.01em] text-gyment-text">Who came today</h2>
        <Link href="/gym-admin/attendance" className="text-[13px] font-semibold !text-[#1f8954] inline-flex items-center gap-1">See all <ArrowRight className="w-3.5 h-3.5" /></Link>
      </div>
      {d.today.recent.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {d.today.recent.map((r, i) => (
            <motion.div key={r.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 + i * 0.05 }}>
              <Link href={`/gym-admin/members/${r.memberId}`} className="h-10 pl-1.5 pr-3.5 rounded-full bg-gyment-text/[0.04] hover:bg-gyment-text/[0.07] inline-flex items-center gap-2 !text-gyment-text transition-colors">
                <span className="w-7 h-7 rounded-full bg-[#2fae68]/15 text-[#1f8954] text-[11px] font-semibold flex items-center justify-center">{r.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')}</span>
                <span className="text-[13.5px] font-medium">{r.name.split(' ')[0]}</span>
                <span className="text-[12px] text-gyment-muted tabular-nums">{time(r.at)}</span>
              </Link>
            </motion.div>
          ))}
        </div>
      ) : (
        <p className="m-0 mt-4 text-[14px] text-gyment-muted">No one yet. Check-ins will show here.</p>
      )}
    </motion.section>
  );
}

const Bone = ({ className = '' }: { className?: string }) => <span className={`block rounded-xl bg-gyment-text/[0.07] animate-pulse ${className}`} />;

function Skeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="g-card !rounded-3xl p-6 space-y-4"><div className="flex items-center gap-2.5"><Bone className="w-10 h-10 !rounded-2xl" /><Bone className="h-4 w-28" /></div><Bone className="h-9 w-32" /><Bone className="h-3.5 w-40" /></div>
        ))}
      </div>
      <div className="g-card p-6 space-y-4"><Bone className="h-5 w-48" />{[0, 1, 2].map((j) => <Bone key={j} className="h-12 w-full" />)}</div>
    </div>
  );
}
