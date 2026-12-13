'use client';

import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { HeartPulse, History, Loader2, Pencil, Printer, Receipt, Target, Trash2, UserCheck } from 'lucide-react';
import { receiptText, waLink } from '@/lib/share/memberMessages';
import { openReceipt } from '@/lib/share/receipt';
import type { RunMemberAction } from '@/types/membershipsUi';
import { EmptyState } from '@/components/gym-admin/shared/list/ListKit';
import { PAY_METHODS } from '@/constants/members';
import { fmtDate, fmtMoney, timeAgo } from '@/lib/formatters';
import type { MemberProfile } from '@/types/memberships';

const methodLabel = (m: string) => PAY_METHODS.find((x) => x.value === m)?.label ?? m;
const row = (i: number) => ({ initial: { opacity: 0, x: -6 }, animate: { opacity: 1, x: 0 }, transition: { delay: Math.min(i, 10) * 0.03 } });

export function PaymentsList({ member }: { member: MemberProfile }) {
  if (!member.payments.length) return <EmptyState icon={Receipt} title="No payments yet" body="Payments you collect for this member show up here with their invoice numbers." />;
  return (
    <ul className="g-stagger m-0 p-0 list-none divide-y divide-primary/10">
      {member.payments.map((p, i) => (
        <motion.li key={p.id} {...row(i)} className="py-3 flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary-dark dark:text-primary flex items-center justify-center shrink-0">
            <Receipt className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-medium text-gyment-text truncate">
              {p.planName ?? 'Payment'} <span className="text-gyment-muted font-normal">· {p.invoiceNumber}</span>
            </div>
            <div className="text-[12px] text-gyment-muted truncate">
              {fmtDate(p.paidAt)} · {methodLabel(p.method)}
              {p.reference ? ` · ${p.reference}` : ''}
              {p.note ? ` · ${p.note}` : ''}
            </div>
          </div>
          <span className="text-[14px] font-semibold tabular-nums text-gyment-text">{fmtMoney(p.amount)}</span>
          <span className="flex items-center gap-1 ml-1">
            <button type="button" title="Print receipt" aria-label="Print receipt" onClick={() => openReceipt(p.id)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05] cursor-pointer">
              <Printer className="w-4 h-4" />
            </button>
            <a title="Send on WhatsApp" aria-label="Send receipt on WhatsApp" href={waLink(member.phone, receiptText(member, p))} target="_blank" rel="noreferrer" className="w-8 h-8 rounded-lg flex items-center justify-center text-[#1f8954] hover:bg-primary/10">
              <WhatsAppIcon className="w-4 h-4" />
            </a>
          </span>
        </motion.li>
      ))}
    </ul>
  );
}


export function DetailsPanel({ member, act, onEditHealth }: { member: MemberProfile; act: RunMemberAction; onEditHealth: () => void }) {
  const rows: [string, React.ReactNode][] = [
    ['Mobile', member.phone],
    ['Email', member.email],
    ['Gender', member.gender.charAt(0) + member.gender.slice(1).toLowerCase()],
    ['Date of birth', member.dateOfBirth ? `${fmtDate(`${member.dateOfBirth}T00:00:00+05:30`)}${member.age ? ` (${member.age} yrs)` : ''}` : null],
    ['Address', member.address],
    ['Trainer', member.trainer?.name],
    ['Joined', fmtDate(member.joinedDate)],
    ['Member app', member.hasAppPin ? 'Using the app' : 'Not set up'],
  ];
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-x-10 gap-y-6">
      <div>
        <dl className="m-0 divide-y divide-primary/10">
          {rows.map(([k, v]) => (
            <div key={k} className="py-2.5 grid grid-cols-[130px_1fr] gap-3 text-[13.5px]">
              <dt className="text-gyment-muted">{k}</dt>
              <dd className="m-0 text-gyment-text break-words">{v || <span className="text-gyment-muted">—</span>}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 rounded-2xl border border-gyment-text/[0.07] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold text-gyment-text">Health & emergency</span>
            <button type="button" onClick={onEditHealth} className="h-8 px-3 rounded-lg text-[12.5px] font-semibold text-[#1f8954] hover:bg-primary/10 inline-flex items-center gap-1.5 cursor-pointer">
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          </div>
          <div className="mt-2 space-y-2 text-[13.5px]">
            <p className="m-0 flex gap-2"><Target className="w-4 h-4 mt-0.5 text-violet-600 shrink-0" /><span>{member.goal || <span className="text-gyment-muted">No goal set</span>}</span></p>
            <p className={`m-0 flex gap-2 ${member.medicalNotes ? 'text-red-700 dark:text-red-300' : ''}`}><HeartPulse className="w-4 h-4 mt-0.5 text-red-500 shrink-0" /><span className="whitespace-pre-wrap">{member.medicalNotes || <span className="text-gyment-muted">No medical notes</span>}</span></p>
            <p className="m-0 flex gap-2"><UserCheck className="w-4 h-4 mt-0.5 text-sky-600 shrink-0" /><span>{member.emergencyName || member.emergencyPhone ? <>{member.emergencyName} {member.emergencyPhone && <a href={`tel:${member.emergencyPhone}`} className="text-[#1f8954]">{member.emergencyPhone}</a>}</> : <span className="text-gyment-muted">No emergency contact</span>}</span></p>
          </div>
        </div>
      </div>
      <NotesPanel member={member} act={act} />
    </div>
  );
}

function NotesPanel({ member, act }: { member: MemberProfile; act: RunMemberAction }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      if (await act({ action: 'add_note', body: text.trim() })) setText('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="text-[14px] font-semibold text-gyment-text mb-2">Staff notes</div>
      <form onSubmit={add} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Prefers the 6 AM slot" maxLength={1000} className="flex-1 h-10 px-3.5 rounded-xl border border-gyment-text/10 bg-transparent text-[13.5px] outline-none focus:border-primary" />
        <button type="submit" disabled={busy || !text.trim()} className="h-10 px-4 rounded-xl bg-[#1f8954] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Add
        </button>
      </form>
      {member.notes && <div className="mt-3 rounded-xl bg-primary/4 px-3.5 py-2.5 text-[13px] text-gyment-text whitespace-pre-wrap"><span className="text-gyment-muted">From the member form: </span>{member.notes}</div>}
      <ul className="g-stagger m-0 mt-2 p-0 list-none divide-y divide-primary/10">
        {member.notesLog.map((n) => (
          <li key={n.id} className="py-2.5 flex items-start gap-3 group">
            <div className="flex-1 min-w-0">
              <p className="m-0 text-[13.5px] text-gyment-text whitespace-pre-wrap wrap-break-word">{n.body}</p>
              <p className="m-0 mt-0.5 text-[12px] text-gyment-muted">{n.author ?? 'Team'} · {timeAgo(n.createdAt)}</p>
            </div>
            <button type="button" aria-label="Delete note" onClick={() => act({ action: 'delete_note', noteId: n.id })} className="w-7 h-7 rounded-lg flex items-center justify-center text-gyment-muted opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-danger cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
        {!member.notesLog.length && !member.notes && <li className="py-3 text-[13px] text-gyment-muted">No notes yet.</li>}
      </ul>
    </div>
  );
}

/* ───────── body measurements ───────── */

/* ───────── history ───────── */

const TONE: Record<string, string> = {
  renew: 'bg-primary', payment: 'bg-[#2fae68]', plan_change: 'bg-primary', cancel: 'bg-stone-400', freeze: 'bg-sky-500', unfreeze: 'bg-sky-300',
  extend: 'bg-violet-500', trainer: 'bg-violet-400', checkin: 'bg-gyment-text/30', checkin_removed: 'bg-red-300', health: 'bg-red-400', measure: 'bg-amber-400', workout: 'bg-emerald-500', note: 'bg-sky-400', profile: 'bg-violet-300',
};

export function HistoryList({ member }: { member: MemberProfile }) {
  if (!member.activity.length) return <EmptyState icon={History} title="No history yet" body="Renewals, payments, freezes, plan changes and check-ins are recorded here with who did them." />;
  return (
    <ol className="m-0 p-0 list-none relative pt-1">
      <span aria-hidden className="absolute left-1 top-3 bottom-3 w-px bg-gyment-text/8" />
      {member.activity.map((a, i) => (
        <motion.li key={a.id} {...row(i)} className="relative pl-6 py-2">
          <span className={`absolute left-0 top-3.5 w-2.25 h-2.25 rounded-full ${TONE[a.type] ?? 'bg-gyment-text/30'}`} />
          <p className="m-0 text-[13.5px] text-gyment-text">{a.text}</p>
          <p className="m-0 text-[12px] text-gyment-muted">
            {a.actor ? `${a.actor} · ` : ''}
            {new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}
          </p>
        </motion.li>
      ))}
    </ol>
  );
}
