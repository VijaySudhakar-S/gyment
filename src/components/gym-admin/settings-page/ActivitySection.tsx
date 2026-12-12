'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { Download, History, Loader2, Search } from 'lucide-react';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { activityApi, downloadExport } from '@/lib/api/gymadmin/activity.api';
import { EmptyState, ListPagination, SkeletonRows } from '@/components/gym-admin/shared/list/ListKit';
import type { ActivityGroup } from '@/types/activityLog';

const GROUPS: { key: ActivityGroup; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'money', label: 'Money' },
  { key: 'checkin', label: 'Check-ins' },
  { key: 'plan', label: 'Plans' },
  { key: 'member', label: 'Member details' },
];
const DOT: Record<string, string> = {
  renew: 'bg-[#2fae68]', payment: 'bg-[#2fae68]', discount: 'bg-amber-400', plan_change: 'bg-[#1f8954]', cancel: 'bg-stone-400', freeze: 'bg-sky-500', unfreeze: 'bg-sky-300',
  extend: 'bg-violet-500', trainer: 'bg-violet-400', checkin: 'bg-gyment-text/30', checkin_removed: 'bg-red-300', health: 'bg-red-400', measure: 'bg-amber-400', workout: 'bg-emerald-500', note: 'bg-sky-400', profile: 'bg-violet-300',
};
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Settings → Activity & data: who did what, and CSV downloads. Owner only. */
export function ActivitySection() {
  const { message } = App.useApp();
  const list = usePagedQuery((q) => activityApi.list(q), { group: 'all' as ActivityGroup, actor: '' }, 20);
  const [busy, setBusy] = useState<string | null>(null);

  const download = async (kind: 'members' | 'payments' | 'checkins') => {
    setBusy(kind);
    try {
      await downloadExport(kind);
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <section className="g-card p-5 sm:p-6">
        <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Download your data</h2>
        <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">CSV files that open in Excel or Google Sheets. Your data is always yours.</p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {([['members', 'Members', 'Plan, dues, trainer'], ['payments', 'Payments', 'Every payment received'], ['checkins', 'Check-ins', 'Last 12 months']] as const).map(([k, label, hint]) => (
            <button key={k} type="button" disabled={!!busy} onClick={() => download(k)} className="group flex items-center gap-3 rounded-2xl border border-gyment-text/[0.07] bg-white/60 dark:bg-white/[0.03] p-3 text-left hover:border-[#2fae68]/35 transition-colors cursor-pointer disabled:opacity-60">
              <span className="w-9 h-9 shrink-0 rounded-xl bg-[#2fae68]/12 text-[#1f8954] flex items-center justify-center">
                {busy === k ? <Loader2 className="w-4.5 h-4.5 animate-spin" /> : <Download className="w-4.5 h-4.5 group-hover:translate-y-0.5 transition-transform" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold text-gyment-text">{label}</span>
                <span className="block text-[12px] text-gyment-muted truncate">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="g-card p-5 sm:p-6">
        <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Activity</h2>
        <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">Who did what — payments, discounts, check-ins, plan changes — across all members.</p>

        <div className="mt-4 flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative lg:w-[260px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gyment-muted pointer-events-none" />
            <input value={list.search} onChange={(e) => list.setSearch(e.target.value)} placeholder="Member, mobile or text" className="w-full h-10 pl-10 pr-3 rounded-full border border-primary/15 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[13.5px] text-gyment-text outline-none focus:border-primary" />
          </div>
          <input value={list.filters.actor} onChange={(e) => list.setFilter('actor', e.target.value)} placeholder="Done by (staff name)" className="lg:w-[200px] h-10 px-4 rounded-full border border-primary/15 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[13.5px] text-gyment-text outline-none focus:border-primary" />
          <div className="flex gap-1 p-1 rounded-full g-glass border overflow-x-auto [scrollbar-width:none]">
            {GROUPS.map((g) => {
              const on = list.filters.group === g.key;
              return (
                <button key={g.key} type="button" onClick={() => list.setFilter('group', g.key)} className={`relative h-8 px-3.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap cursor-pointer ${on ? 'text-white' : 'text-gyment-muted hover:text-gyment-text'}`}>
                  {on && <motion.span layoutId="activity-group" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 450, damping: 38 }} />}
                  <span className="relative">{g.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`mt-3 transition-opacity ${list.loading && list.data ? 'opacity-60' : ''}`}>
          {!list.data ? (
            <SkeletonRows rows={6} />
          ) : !list.data.items.length ? (
            <EmptyState icon={History} title="Nothing here yet" body="Actions on members show up here with the name of who did them." />
          ) : (
            <ul className="m-0 p-0 list-none divide-y divide-gyment-text/[0.06]">
              {list.data.items.map((a) => (
                <li key={a.id} className="py-2.5 flex items-start gap-3">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${DOT[a.type] ?? 'bg-gyment-text/30'}`} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px] text-gyment-text">
                      <Link href={`/members/${a.member.id}`} className="font-semibold !text-gyment-text hover:!text-primary-dark">{a.member.name}</Link>
                      <span className="text-gyment-muted"> · {a.text}</span>
                    </span>
                    <span className="block text-[12px] text-gyment-muted">{when(a.at)}{a.actorName ? ` · by ${a.actorName}` : ''}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {list.data && list.data.total > 0 && (
          <div className="mt-3"><ListPagination page={list.page} pageSize={list.pageSize} total={list.data.total} noun="actions" onChange={list.setPage} /></div>
        )}
      </section>
    </div>
  );
}
