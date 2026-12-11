'use client';

import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import React, { useState } from 'react';
import { Dropdown, Tooltip } from 'antd';
import type { MenuProps } from 'antd';
import { AlertTriangle, CalendarCheck, Check, Dumbbell, HeartPulse, IndianRupee, Loader2, Mail, MoreHorizontal, Phone, Snowflake, Target, Wallet } from 'lucide-react';
import { MEMBER_STATE_META, durationLabel } from '@/constants/members';
import { fmtDate, fmtMoney, initials2, timeAgo } from '@/lib/formatters';
import { reminderText, waLink } from '@/lib/share/memberMessages';
import { useGymPayInfo } from '@/hooks/useGymPayInfo';
import type { ProfileHeaderProps } from '@/types/membershipsUi';

const DAY = 86_400_000;
const btnPrimary = 'h-10 px-5 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13.5px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-2 disabled:opacity-60';
const btnGhost = 'h-10 px-4 rounded-xl border border-gyment-text/10 text-gyment-text text-[13.5px] font-semibold cursor-pointer hover:bg-gyment-text/[0.03] inline-flex items-center gap-2 disabled:opacity-60';
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Who the member is, where their plan stands, and the one action that matters right now. */
export function ProfileOverview(props: ProfileHeaderProps) {
  const { member: m, canDelete, canAssignTrainer, can, busy, onCheckIn, onUndoCheckIn, onRenew, onCollect, onOpen, onEndFreeze, onEdit, onToggleActive, onDelete } = props;
  const st = MEMBER_STATE_META[m.state];
  const c = m.current;
  const soon = !!c && (c.daysLeft ?? 0) <= 7;
  const lastEnded = m.periods.find((p) => p.status === 'ended');
  const [now] = useState(() => Date.now());
  const pay = useGymPayInfo();
  const daysSinceEnd = !c && lastEnded ? Math.max(0, Math.floor((now - new Date(lastEnded.endDate).getTime()) / DAY)) : null;

  /* ── the main button follows the situation ── */
  const checkInBtn = !can.checkIn ? null : m.checkedInToday ? (
    <span className="h-10 pl-3 pr-1.5 rounded-xl bg-primary/10 text-primary-dark dark:text-primary text-[13px] font-semibold inline-flex items-center gap-2">
      <Check className="w-4 h-4" /> In at {timeOf(m.checkedInToday)}
      <button type="button" onClick={onUndoCheckIn} disabled={busy === 'undo'} className="h-7 px-2 rounded-lg text-[12px] font-medium text-gyment-muted hover:text-danger hover:bg-white/70 cursor-pointer">
        Undo
      </button>
    </span>
  ) : m.checkInBlock ? (
    <Tooltip title={`Can’t check in: ${m.checkInBlock}`}>
      <span className={`${btnGhost} opacity-50 !cursor-not-allowed`}>Check in</span>
    </Tooltip>
  ) : (
    <button type="button" onClick={onCheckIn} disabled={busy === 'checkin'} className={btnPrimary}>
      {busy === 'checkin' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarCheck className="w-4 h-4" />} Check in
    </button>
  );

  let actions: React.ReactNode;
  if (m.state === 'inactive') actions = <button type="button" onClick={onToggleActive} className={btnPrimary}>Mark active</button>;
  else if (m.state === 'frozen') actions = <button type="button" onClick={onEndFreeze} disabled={busy === 'unfreeze'} className={btnPrimary}>{busy === 'unfreeze' && <Loader2 className="w-4 h-4 animate-spin" />}End freeze</button>;
  else if (m.state === 'expired' || m.state === 'no_plan')
    actions = (
      <>
        {m.dues > 0 && can.payments && <button type="button" onClick={onCollect} className={btnGhost}>Collect {fmtMoney(m.dues)}</button>}
        <button type="button" onClick={onRenew} className={btnPrimary}>Renew</button>
      </>
    );
  else if (m.dues > 0)
    actions = (
      <>
        {!can.checkIn ? null : m.checkedInToday || m.checkInBlock ? checkInBtn : <button type="button" onClick={onCheckIn} disabled={busy === 'checkin'} className={btnGhost}>Check in</button>}
        {can.payments && <button type="button" onClick={onCollect} className={btnPrimary}>Collect {fmtMoney(m.dues)}</button>}
      </>
    );
  else if (m.state === 'expiring' && !m.upcoming)
    actions = (
      <>
        {!can.checkIn ? null : m.checkedInToday ? checkInBtn : <button type="button" onClick={onCheckIn} disabled={busy === 'checkin' || !!m.checkInBlock} className={btnGhost}>Check in</button>}
        <button type="button" onClick={onRenew} className={btnPrimary}>Renew</button>
      </>
    );
  else actions = checkInBtn;

  const live = !!c && m.state !== 'inactive' && can.membership;
  const menu: MenuProps['items'] = [
    { key: 'renew', label: 'Renew / add next plan', onClick: onRenew },
    ...(live ? [{ key: 'plan', label: 'Change plan', onClick: () => onOpen('plan') }] : []),
    ...(live && !m.freeze ? [{ key: 'freeze', label: 'Freeze membership', onClick: () => onOpen('freeze') }] : []),
    ...(m.freeze && can.membership ? [{ key: 'unfreeze', label: m.freeze.active ? 'End freeze now' : 'Cancel scheduled freeze', onClick: onEndFreeze }] : []),
    ...(live ? [{ key: 'days', label: 'Add free days', onClick: () => onOpen('days') }] : []),
    { type: 'divider' as const },
    ...(canAssignTrainer ? [{ key: 'trainer', label: 'Change trainer', onClick: () => onOpen('trainer') }] : []),
    { key: 'remind', label: <a href={waLink(m.phone, reminderText(m, pay.upiId))} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2"><WhatsAppIcon className="w-4 h-4" /> Send WhatsApp reminder</a> },
    { type: 'divider' as const },
    { key: 'edit', label: 'Edit details', onClick: onEdit },
    { key: 'health', label: 'Health & emergency', onClick: () => onOpen('health') },
    { key: 'toggle', label: m.state === 'inactive' ? 'Mark active' : 'Mark inactive', onClick: onToggleActive },
    ...(canDelete ? [{ type: 'divider' as const }, { key: 'del', label: 'Delete member', danger: true, onClick: onDelete }] : []),
  ];

  /* ── one line that explains anything unusual ── */
  let banner: { tone: string; icon: React.ElementType; text: React.ReactNode; action?: React.ReactNode } | null = null;
  if (m.state === 'inactive')
    banner = { tone: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-200', icon: AlertTriangle, text: <>Marked inactive. They’re hidden from active lists and can’t check in. Plans and payments are kept.</> };
  else if (m.state === 'frozen' && m.freeze)
    banner = { tone: 'bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200', icon: Snowflake, text: <>Frozen until <b>{fmtDate(m.freeze.endDate)}</b>{m.freeze.reason ? ` — ${m.freeze.reason}` : ''}. Check-in is paused and the end date has moved {m.freeze.days} days later.</> };
  else if (m.freeze && !m.freeze.active)
    banner = { tone: 'bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200', icon: Snowflake, text: <>Freeze booked {fmtDate(m.freeze.startDate)} – {fmtDate(m.freeze.endDate)}{m.freeze.reason ? ` — ${m.freeze.reason}` : ''}.</> };
  else if (m.state === 'expired' && lastEnded)
    banner = { tone: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-200', icon: AlertTriangle, text: <>Plan ended {daysSinceEnd === 0 ? 'today' : `${daysSinceEnd} day${daysSinceEnd === 1 ? '' : 's'} ago`} ({fmtDate(lastEnded.endDate)}). Check-in is blocked until they renew.</>, action: <a href={waLink(m.phone, reminderText(m, pay.upiId))} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2 inline-flex items-center gap-1"><WhatsAppIcon className="w-3.5 h-3.5" /> Remind on WhatsApp</a> };
  else if (m.state === 'expiring' && c)
    banner = { tone: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200', icon: AlertTriangle, text: <>Ends in {c.daysLeft} day{c.daysLeft === 1 ? '' : 's'} on {fmtDate(c.endDate)} and no renewal is booked.</>, action: <a href={waLink(m.phone, reminderText(m, pay.upiId))} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2 inline-flex items-center gap-1"><WhatsAppIcon className="w-3.5 h-3.5" /> Remind on WhatsApp</a> };
  else if (m.state === 'no_plan')
    banner = { tone: 'bg-stone-100 text-stone-700 dark:bg-white/[0.05] dark:text-stone-300', icon: AlertTriangle, text: <>No plan yet. Use Renew to give them a plan before they can check in.</> };

  const facts: { k: string; v: React.ReactNode; icon: React.ElementType; tint: string }[] = [
    { k: 'Due', v: m.dues > 0 ? <span className="text-danger font-semibold">{fmtMoney(m.dues)}</span> : 'Nothing', icon: Wallet, tint: m.dues > 0 ? 'bg-red-50 text-red-600 dark:bg-red-500/10' : 'bg-primary/10 text-primary-dark' },
    { k: 'Paid so far', v: fmtMoney(m.totalPaid), icon: IndianRupee, tint: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10' },
    { k: 'Last visit', v: m.visits.last ? timeAgo(m.visits.last) : 'Not yet', icon: CalendarCheck, tint: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10' },
    { k: 'Trainer', v: m.trainer?.name ?? 'Not assigned', icon: Dumbbell, tint: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10' },
  ];

  return (
    <div className="min-w-0">
      {/* identity + actions */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <span className={`w-14 h-14 rounded-full text-white flex items-center justify-center text-[20px] font-semibold shrink-0 ${m.state === 'inactive' ? 'bg-red-500 shadow-[0_8px_18px_-8px_rgba(220,38,38,0.7)]' : 'bg-[#1f8954] shadow-[0_8px_18px_-8px_rgba(31,137,84,0.7)]'}`}>{initials2(m.name, '?')}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="m-0 text-[22px] font-semibold tracking-[-0.01em] text-gyment-text truncate">{m.name}</h2>
              <span className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-md text-[12.5px] font-medium ${st.chip}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                {st.label}
              </span>
              {m.medicalNotes && (
                <Tooltip title={m.medicalNotes}>
                  <button type="button" onClick={() => onOpen('health')} className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-red-50 text-red-600 dark:bg-red-500/10 text-[12px] font-medium cursor-pointer">
                    <HeartPulse className="w-3.5 h-3.5" /> Medical note
                  </button>
                </Tooltip>
              )}
              {m.goal && (
                <span className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-violet-50 text-violet-700 dark:bg-violet-500/10 text-[12px] font-medium">
                  <Target className="w-3.5 h-3.5" /> {m.goal}
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-gyment-muted">
              <span className="tabular-nums">{m.memberCode}</span>
              <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1.5 hover:text-gyment-text">
                <Phone className="w-3.5 h-3.5" />
                {m.phone}
              </a>
              <a href={waLink(m.phone)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="inline-flex items-center gap-1.5 text-[#1f8954] hover:underline">
                <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
              </a>
              {m.email && (
                <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1.5 hover:text-gyment-text truncate">
                  <Mail className="w-3.5 h-3.5" />
                  {m.email}
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
          <Dropdown trigger={['click']} placement="bottomRight" menu={{ items: menu }}>
            <button type="button" aria-label="More actions" className="w-10 h-10 rounded-xl border border-gyment-text/10 flex items-center justify-center text-gyment-muted hover:text-gyment-text cursor-pointer">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </Dropdown>
        </div>
      </div>

      {banner && (
        <div className={`mt-5 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] ${banner.tone}`}>
          <banner.icon className="w-4 h-4 shrink-0" />
          <span className="flex-1 min-w-[200px]">{banner.text}</span>
          {banner.action}
        </div>
      )}

      {/* plan — one tick per day of the period */}
      <div className={`${banner ? 'mt-3' : 'mt-6'} rounded-2xl p-4 sm:p-5 ${m.state === 'expired' || m.state === 'inactive' ? 'bg-red-50/60 dark:bg-red-500/[0.06]' : m.state === 'frozen' ? 'bg-sky-50/70 dark:bg-sky-500/[0.06]' : 'bg-primary/[0.06] dark:bg-white/[0.04]'}`}>
        <div className="flex items-end gap-5">
          <div className="shrink-0 min-w-[64px]">
            <div className={`text-[44px] leading-none font-semibold tracking-[-0.03em] tabular-nums ${!c ? (daysSinceEnd != null ? 'text-red-600' : 'text-gyment-muted') : soon ? 'text-amber-600' : m.state === 'frozen' ? 'text-sky-600' : 'text-[#1f8954] dark:text-primary'}`}>{c ? c.daysLeft : daysSinceEnd ?? '—'}</div>
            <div className="mt-1 text-[12.5px] text-gyment-muted">{c ? 'days left' : daysSinceEnd != null ? 'days since end' : 'no plan'}</div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div className="text-[15px] text-gyment-text">
                <span className="font-semibold">{c?.plan.name ?? m.upcoming?.plan.name ?? lastEnded?.plan.name ?? 'Membership'}</span>
                {(c ?? m.upcoming ?? lastEnded) && <span className="text-gyment-muted"> {durationLabel((c ?? m.upcoming ?? lastEnded)!.plan.durationMonths)}</span>}
              </div>
              <div className={`text-[13px] ${soon ? 'text-amber-700 dark:text-amber-300 font-semibold' : 'text-gyment-muted'}`}>
                {c ? `${c.daysLeft} of ${c.totalDays} days left` : m.upcoming ? `Starts ${fmtDate(m.upcoming.startDate)}` : lastEnded ? 'Ended' : 'Renew to start'}
              </div>
            </div>
            {c ? (
              <div className="mt-2.5 flex gap-[3px]" aria-label={`${c.totalDays - (c.daysLeft ?? 0)} of ${c.totalDays} days used`}>
                {Array.from({ length: Math.min(c.totalDays, 92) }).map((_, i) => {
                  const n = Math.min(c.totalDays, 92);
                  const usedDays = Math.round(((c.totalDays - (c.daysLeft ?? 0)) / c.totalDays) * n);
                  const isToday = i === usedDays;
                  return <span key={i} className={`flex-1 h-5 rounded-[2px] ${i < usedDays ? (soon ? 'bg-amber-400' : m.state === 'frozen' ? 'bg-sky-400' : 'bg-[#2fae68]') : isToday ? 'bg-gyment-text/60' : 'bg-gyment-text/[0.08]'}`} />;
                })}
              </div>
            ) : (
              <div className={`mt-2.5 h-5 rounded ${daysSinceEnd != null ? 'bg-red-200/60 dark:bg-red-500/20' : 'bg-gyment-text/[0.06]'}`} />
            )}
            <div className="mt-1.5 flex justify-between text-[12px] text-gyment-muted tabular-nums">
              <span>{c ? fmtDate(c.startDate) : lastEnded ? fmtDate(lastEnded.startDate) : ''}</span>
              <span>{c ? fmtDate(c.endDate) : lastEnded ? fmtDate(lastEnded.endDate) : ''}</span>
            </div>
          </div>
        </div>
        {m.upcoming && c && <p className="m-0 mt-2 text-[12.5px] text-primary-dark dark:text-primary">Renewed — {m.upcoming.plan.name} starts {fmtDate(m.upcoming.startDate)}</p>}
      </div>

      {/* facts */}
      <dl className="m-0 mt-5 grid grid-cols-2 2xl:grid-cols-4 gap-x-6 gap-y-4">
        {facts.map(({ k, v, icon: Icon, tint }) => (
          <div key={k} className="flex items-center gap-3 min-w-0">
            <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tint}`}>
              <Icon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <dt className="text-[12px] text-gyment-muted">{k}</dt>
              <dd className="m-0 text-[14.5px] font-medium text-gyment-text truncate">{v}</dd>
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}
