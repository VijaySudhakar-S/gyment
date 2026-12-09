'use client';

import { CountUp } from '@/components/shared/CountUp';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { RowsSkeleton } from '@/components/gym-admin/shared/Skeletons';
import React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, QrCode, UserCheck } from 'lucide-react';
import { EmptyState } from '@/components/gym-admin/shared/list/ListKit';
import { fmtMoney, initials2 } from '@/lib/formatters';
import { waLink } from '@/lib/share/memberMessages';
import type { CheckInBoard, MissingMember, TodayCheckIn } from '@/types/checkin';


const timeParts = (iso: string) => {
  const t = new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const [hm, ap] = t.split(' ');
  return { hm, ap: (ap ?? '').toUpperCase() };
};

/** Heading of the check-in card: what to do, and one clear number for today. */
export function DeskSummary({ board }: { board: CheckInBoard | null }) {
  const s = board?.stats;
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="m-0 text-[20px] sm:text-[22px] font-semibold tracking-tight text-gyment-text">Who’s at the desk?</h2>
        <p className="m-0 mt-1 text-[13px] text-gyment-muted">Type a name, mobile or member code, then tap <b className="font-semibold text-gyment-text">Check in</b>.</p>
      </div>
      <div className="shrink-0 text-right">
        <div className="text-[28px] sm:text-[32px] font-bold tracking-tight tabular-nums leading-none text-[#0f3d26] dark:text-white">{s ? <CountUp to={s.total} /> : <span className="g-bone inline-block h-7 w-10" />}</div>
        <div className="mt-1 text-[12px] text-gyment-muted whitespace-nowrap">
          in today{s ? (
            <>
              {' · '}
              <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-violet-500" />{s.qr} QR</span>
              {' · '}
              <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-sky-500" />{s.desk} desk</span>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Check-ins per hour across the day, now marked. */
export function HourStrip({ board }: { board: CheckInBoard | null }) {
  if (!board) return null;
  const max = Math.max(1, ...board.hours.map((h) => h.count));
  const now = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date())) % 24;
  const label = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? 'a' : 'p'}`;
  return (
    <div>
      <div aria-label="Check-ins by hour" className="flex items-end gap-[3px] h-10">
        {board.hours.map((h) => (
          <div key={h.hour} className="flex-1 h-full flex items-end" title={`${h.count} check-in${h.count === 1 ? '' : 's'} at ${label(h.hour)}`}>
            <motion.span
              initial={{ height: 0 }}
              animate={{ height: `${h.count ? Math.max(14, (h.count / max) * 100) : 6}%` }}
              transition={{ duration: 0.5 }}
              className={`w-full rounded-[3px] ${h.count ? 'bg-[#2fae68]' : h.hour === now ? 'bg-gyment-text/30' : h.hour > now ? 'bg-gyment-text/[0.04]' : 'bg-gyment-text/[0.09]'}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex text-[10.5px] text-gyment-muted">
        {board.hours.map((h) => (
          <span key={h.hour} className="flex-1 text-center">{h.hour % 6 === 0 ? label(h.hour) : h.hour === now && h.hour % 6 !== 1 && h.hour % 6 !== 5 ? 'now' : ''}</span>
        ))}
      </div>
    </div>
  );
}

export function TodayList({ board, onUndo }: { board: CheckInBoard | null; onUndo: (c: TodayCheckIn) => void }) {
  if (!board) return <RowsSkeleton rows={4} padded={false} />;
  const items = board.items;
  return (
    <div>
      {!items.length ? (
        <EmptyState icon={CalendarCheck} title="No check-ins yet today" body="Check-ins will appear here." />
      ) : (
        <ul className="g-stagger m-0 p-0 list-none">
          <AnimatePresence initial={false}>
            {items.map((c) => (
              <motion.li key={c.id} layout initial={{ opacity: 0, backgroundColor: 'rgba(47,174,104,0.12)' }} animate={{ opacity: 1, backgroundColor: 'rgba(47,174,104,0)' }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} className="py-3 px-2 -mx-2 rounded-xl flex items-center gap-3 group hover:bg-gyment-text/[0.02]">
                <span className="w-[52px] sm:w-[64px] shrink-0 leading-tight">
                  <span className="block text-[16px] font-semibold tabular-nums text-gyment-text">{timeParts(c.at).hm}</span>
                  <span className="block text-[11px] text-gyment-muted">{timeParts(c.at).ap}</span>
                </span>
                <span className="hidden sm:flex w-9 h-9 rounded-full bg-primary/10 text-primary-dark items-center justify-center text-[13px] font-semibold shrink-0">{initials2(c.name, '?')}</span>
                <div className="min-w-0 flex-1">
                  <Link href={`/gym-admin/members/${c.memberId}`} className="block truncate text-[14px] font-medium text-gyment-text hover:underline">{c.name}</Link>
                  <div className="text-[12px] text-gyment-muted truncate">{c.memberCode}{c.plan ? ` · ${c.plan}` : ''}</div>
                </div>
                {c.dues > 0 && <span className="hidden sm:inline-flex h-6 px-2 rounded-md bg-red-50 text-red-600 text-[11.5px] font-semibold items-center">{fmtMoney(c.dues)} due</span>}
                {c.endingSoon && <span className="hidden sm:inline-flex h-6 px-2 rounded-md bg-amber-50 text-amber-700 text-[11.5px] font-semibold items-center">Renew soon</span>}
                <span className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold shrink-0 ${c.method === 'QR_CODE' ? 'bg-violet-50 text-violet-700 dark:bg-violet-500/10' : 'bg-sky-50 text-sky-700 dark:bg-sky-500/10'}`}>
                  {c.method === 'QR_CODE' ? <QrCode className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{c.method === 'QR_CODE' ? 'QR' : 'Desk'}</span>
                </span>
                <button type="button" onClick={() => onUndo(c)} className="h-8 px-2 rounded-lg text-[12px] font-medium text-gyment-muted hover:text-danger hover:bg-red-50 cursor-pointer shrink-0">
                  Undo
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

export function MissingList({ items, gymName, days, onDays }: { items: MissingMember[] | null; gymName: string; days: number; onDays: (d: number) => void }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2">
        {[5, 10, 30].map((d) => (
          <button key={d} type="button" onClick={() => onDays(d)} className={`h-8 px-3 rounded-full text-[12.5px] font-semibold cursor-pointer ${days === d ? 'bg-primary text-white' : 'text-gyment-muted hover:text-gyment-text'}`}>
            {d}+ days
          </button>
        ))}
      </div>
      {!items ? (
        <RowsSkeleton rows={4} padded={false} />
      ) : !items.length ? (
        <EmptyState icon={UserCheck} title="Everyone’s showing up" body={`No member with a running plan has been away for ${days}+ days.`} />
      ) : (
        <ul className="g-stagger m-0 p-0 list-none divide-y divide-gyment-text/[0.06]">
          {items.map((m) => (
            <li key={m.id} className="py-2.5 px-1 flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center text-[13px] font-semibold shrink-0">{initials2(m.name, '?')}</span>
              <div className="min-w-0 flex-1">
                <Link href={`/gym-admin/members/${m.id}`} className="text-[14px] font-medium text-gyment-text hover:underline">{m.name}</Link>
                <div className="text-[12px] text-gyment-muted truncate">{m.memberCode}{m.plan ? ` · ${m.plan}` : ''}</div>
              </div>
              <span className="text-[12.5px] text-amber-700 font-medium shrink-0">{m.daysAway == null ? 'Never came' : `${m.daysAway} days away`}</span>
              <a
                href={waLink(m.phone, `Hi ${m.name.split(' ')[0]}, we miss you at ${gymName}! Your membership is still running — come in for a session this week.`)}
                target="_blank"
                rel="noreferrer"
                aria-label={`Message ${m.name} on WhatsApp`}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#1f8954] hover:bg-primary/10 shrink-0"
              >
                <WhatsAppIcon className="w-4 h-4" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
