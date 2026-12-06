'use client';

import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { Empty } from '@/components/super-admin/analytics/AnalyticsKit';
import { fmtDate } from '@/lib/formatters';
import { waLink, waNumber } from '@/lib/share/memberMessages';
import type { AtRiskMember, CohortRow, LapsedMember, TrainerRow } from '@/types/analyticsGym';

/** Card shell used across the page. */
export function Card({ title, hint, right, children, className = '' }: { title: string; hint?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`g-card p-5 sm:p-6 min-w-0 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="m-0 text-[15px] font-semibold text-gyment-text">{title}</h3>
          {hint && <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">{hint}</p>}
        </div>
        {right}
      </div>
      <div className="min-h-0 flex-1 flex flex-col">{children}</div>
    </section>
  );
}

/** One quiet line in place of a level the plan doesn't include. */
export function Locked({ title, level, planName }: { title: string; level: string; planName: string | null }) {
  return (
    <div className="g-card px-5 py-4 flex flex-wrap items-center gap-3">
      <span className="w-9 h-9 rounded-xl bg-gyment-text/[0.05] text-gyment-muted flex items-center justify-center shrink-0"><Lock className="w-4 h-4" /></span>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-gyment-text">{title}</div>
        <div className="text-[12.5px] text-gyment-muted">Comes with {level} analytics{planName ? ` (${planName} plan)` : ''}.</div>
      </div>
      <Link href="/gym-admin/settings" className="h-9 px-4 inline-flex items-center rounded-xl border border-gyment-text/10 text-[13px] font-semibold text-gyment-text hover:bg-gyment-text/[0.03]">See plans</Link>
    </div>
  );
}

const TONES = {
  amber: { box: 'bg-amber-50/70 dark:bg-amber-500/[0.06]', pill: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200', icon: 'text-amber-600' },
  red: { box: 'bg-red-50/70 dark:bg-red-500/[0.06]', pill: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-200', icon: 'text-red-600' },
  gray: { box: 'bg-gyment-text/[0.035]', pill: 'bg-gyment-text/[0.08] text-gyment-text', icon: 'text-gyment-muted' },
} as const;

/** One tinted column of people to act on. Each row: who, why, their number, and a WhatsApp "Remind" button. */
export function ActionList<P extends { id: string; name: string; phone: string }>({
  title,
  icon: Icon,
  tone,
  total,
  people,
  detail,
  empty,
  more,
  message,
}: {
  title: string;
  icon: React.ElementType;
  tone: keyof typeof TONES;
  total: number;
  people: P[];
  detail: (p: P) => React.ReactNode;
  empty: string;
  more: { href: string; label: string };
  message: (p: P) => string;
}) {
  const t = TONES[tone];
  return (
    <div className={`rounded-2xl p-4 min-w-0 flex flex-col ${t.box}`}>
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 ${t.icon}`} />
        <span className="text-[14px] font-semibold text-gyment-text">{title}</span>
        <span className={`ml-auto min-w-[28px] h-6 px-2 rounded-full inline-flex items-center justify-center text-[12px] font-semibold tabular-nums ${t.pill}`}>{total}</span>
      </div>
      {people.length ? (
        <ul className="g-stagger m-0 mt-3 p-0 list-none space-y-2">
          {people.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl bg-white dark:bg-white/[0.04] px-3 py-2.5 shadow-[0_1px_2px_rgba(20,48,31,0.05)]">
              <span className="min-w-0 flex-1">
                <Link href={`/gym-admin/members/${p.id}`} className="block text-[13.5px] font-semibold text-gyment-text truncate hover:underline">{p.name}</Link>
                <span className="block text-[12px] text-gyment-muted truncate">{detail(p)}</span>
              </span>
              <a
                href={waLink(p.phone, message(p))}
                target="_blank"
                rel="noreferrer"
                title={`WhatsApp +${waNumber(p.phone)}`}
                className="h-8 px-3 rounded-lg bg-[#25D366]/10 text-[#128C4B] hover:bg-[#25D366]/20 text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <WhatsAppIcon className="w-3.5 h-3.5" /> Remind
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 mt-3 text-[13px] text-gyment-muted">{empty}</p>
      )}
      {total > people.length && (
        <Link href={more.href} className="mt-3 text-[12.5px] font-semibold text-primary-dark dark:text-primary">
          {more.label} ({total})
        </Link>
      )}
    </div>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 19 }, (_, i) => i + 5); // 5 AM – 11 PM

/** Busy days × hours (5 AM – 11 PM). Darker = more check-ins. */
export function Heatmap({ data }: { data: number[][] }) {
  const max = Math.max(1, ...data.flat());
  const lbl = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;
  return (
    <div className="overflow-x-auto">
      <div className="min-w-130">
        <div className="grid grid-cols-[40px_repeat(19,minmax(0,1fr))] gap-1.25 mb-10">
          {data.map((row, d) => (
            <React.Fragment key={d}>
              <span className="text-[12px] text-gyment-muted leading-[24px]">{DAYS[d]}</span>
              {HOURS.map((h) => {
                const n = row[h] ?? 0;
                return <span key={h} title={`${DAYS[d]}, ${lbl(h)}: ${n} check-in${n === 1 ? '' : 's'}`} className="h-6 rounded-md" style={{ background: n ? `rgba(47,174,104,${0.2 + (n / max) * 0.8})` : 'var(--heat-empty)' }} />;
              })}
            </React.Fragment>
          ))}
          <span />
          {HOURS.map((h) => (
            <span key={h} className="pt-1 text-[10.5px] text-gyment-muted text-center whitespace-nowrap">{h % 3 === 0 ? lbl(h) : ''}</span>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-gyment-muted">
          Quiet
          {[0.05, 0.3, 0.55, 0.8, 1].map((o, i) => (
            <span key={i} className="w-4 h-4 rounded" style={{ background: i ? `rgba(47,174,104,${o})` : 'var(--heat-empty)' }} />
          ))}
          Busy
        </div>
      </div>
    </div>
  );
}

export function PeopleList({ items, gymName, kind }: { items: (LapsedMember | AtRiskMember)[]; gymName: string; kind: 'lapsed' | 'risk' }) {
  if (!items.length) return <Empty>{kind === 'lapsed' ? 'Everyone renewed. 🎉' : 'Everyone is coming regularly. 🎉'}</Empty>;
  return (
    <ul className="g-stagger m-0 p-0 list-none divide-y divide-primary/10">
      {items.slice(0, 30).map((m) => {
        const first = m.name.split(' ')[0];
        const msg = kind === 'lapsed' ? `Hi ${first}, we miss you at ${gymName}! Your ${m.plan} membership has ended — renew this week and get back on track.` : `Hi ${first}, we haven't seen you at ${gymName} for a few days. Everything okay? Your plan is still running — see you soon!`;
        return (
          <li key={m.id} className="py-2.5 flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <Link href={`/gym-admin/members/${m.id}`} className="block text-[13.5px] font-medium text-gyment-text truncate hover:text-primary-dark">{m.name}</Link>
              <span className="block text-[12px] text-gyment-muted truncate">
                {'endedOn' in m ? `${m.plan} plan ended on ${fmtDate(m.endedOn)}` : `Used to come ${m.before} times in 2 weeks, now only ${m.recent}`}
              </span>
            </span>
            <a href={waLink(m.phone, msg)} target="_blank" rel="noreferrer" aria-label={`Message ${m.name} on WhatsApp`} className="w-8 h-8 rounded-lg flex items-center justify-center text-[#1f8954] hover:bg-primary/10 shrink-0">
              <WhatsAppIcon className="w-4 h-4" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

const cell = (v: number | null) => (v == null ? <span className="text-gyment-muted">—</span> : <span className="inline-block min-w-[48px] px-2 py-1 rounded-md text-[12.5px] font-semibold tabular-nums" style={{ background: `rgba(31,137,84,${0.08 + (v / 100) * 0.5})`, color: v > 60 ? '#fff' : undefined }}>{v}%</span>);

/** Plain version: for each joining month, how many are still with you today. */
export function CohortTable({ rows }: { rows: CohortRow[] }) {
  const list = rows.filter((r) => r.joined > 0);
  if (!list.length) return <Empty>No members joined in the last 6 months.</Empty>;
  return (
    <ul className="g-stagger m-0 p-0 list-none space-y-3">
      {list.map((r) => {
        const left = r.joined - r.activeNow;
        const pctStay = Math.round((r.activeNow / r.joined) * 100);
        return (
          <li key={r.label}>
            <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
              <span className="text-gyment-text">
                <b className="font-semibold">{r.joined}</b> joined in {r.label}
              </span>
              <span className="text-gyment-muted">
                <b className="text-[#1f8954] font-semibold">{r.activeNow} still with you</b>
                {left > 0 && <> · {left} left</>}
              </span>
            </div>
            <div className="mt-1.5 flex h-2.5 rounded-full overflow-hidden bg-red-100 dark:bg-red-500/15">
              <span className="bg-[#2fae68]" style={{ width: `${pctStay}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** One card per trainer: how many members, how regularly they come, and how many renew. */
/** 11.4 visits a month → "about 3 days a week" (plain words, whole numbers). */
const weekly = (perMonth: number) => {
  if (!perMonth) return 'Not coming';
  const w = perMonth / 4.3;
  if (w < 1) return 'Less than once a week';
  const n = Math.round(w);
  return n >= 6 ? 'Almost every day' : `About ${n} day${n === 1 ? '' : 's'} a week`;
};

export function TrainerTable({ rows }: { rows: TrainerRow[] }) {
  if (!rows.length) return <Empty>No trainers yet.</Empty>;
  const maxVisits = Math.max(1, ...rows.map((r) => r.visitsPerMember));
  const tone = (v: number | null) => (v == null ? 'bg-gyment-text/15' : v >= 60 ? 'bg-[#2fae68]' : v >= 35 ? 'bg-amber-400' : 'bg-red-400');
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {rows.map((t) => (
        <div key={t.id} className="rounded-2xl border border-gyment-text/[0.07] bg-white/70 dark:bg-white/[0.03] p-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-[#1f8954] text-white flex items-center justify-center text-[14px] font-semibold shrink-0">{t.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
            <div className="min-w-0">
              <div className="text-[14.5px] font-semibold text-gyment-text truncate">{t.name}</div>
              <div className="text-[12.5px] text-gyment-muted">{t.members ? `Trains ${t.members} member${t.members === 1 ? '' : 's'}` : 'No members assigned'}</div>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <div className="flex justify-between text-[12.5px]">
                <span className="text-gyment-muted">Their members come</span>
                <span className="font-semibold text-gyment-text">{weekly(t.visitsPerMember)}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-gyment-text/[0.06] overflow-hidden">
                <span className="block h-full rounded-full bg-[#2fae68]" style={{ width: `${(t.visitsPerMember / maxVisits) * 100}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[12.5px]">
                <span className="text-gyment-muted">Renewed their plan</span>
                <span className="font-semibold text-gyment-text tabular-nums">{t.renewalRate == null ? 'No plans ended yet' : `${Math.round(t.renewalRate)}%`}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-gyment-text/[0.06] overflow-hidden">
                <span className={`block h-full rounded-full ${tone(t.renewalRate)}`} style={{ width: `${t.renewalRate ?? 0}%` }} />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
