'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Building2, Phone, Search } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { Empty, MHeader, Rise, Stagger, fmtDay } from '@/components/member/MemberKit';
import { STATE_LOOK, inr } from '@/components/dealer/DealerShell';
import { dealerApi } from '@/lib/api/dealer/dealer.api';
import type { DealerGymRow, DealerGymState } from '@/types/dealer';

const FILTERS: { key: 'all' | DealerGymState; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'trial', label: 'On trial' },
  { key: 'active', label: 'Paying' },
  { key: 'due', label: 'Due' },
  { key: 'expired', label: 'Stopped' },
];

/** Every gym this partner brought, with its status and what it earned them. */
export default function DealerGymsPage() {
  const [rows, setRows] = useState<DealerGymRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all');
  const [q, setQ] = useState('');
  useEffect(() => {
    dealerApi.gyms().then(setRows).catch((e) => setError((e as Error).message));
  }, []);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => (filter === 'all' || r.state === filter) && (!s || r.name.toLowerCase().includes(s) || (r.city ?? '').toLowerCase().includes(s)));
  }, [rows, filter, q]);

  if (error) return <Empty icon={AlertCircle} title="Couldn’t load your gyms" hint={error} />;
  if (!rows) return <div className="space-y-3 animate-pulse">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-[20px] bg-gyment-text/[0.05]" />)}</div>;

  const total = rows.reduce((a, r) => a + r.earned, 0);
  return (
    <Stagger className="space-y-4">
      <Rise><MHeader title="My gyms" subtitle={`${rows.length} gym${rows.length === 1 ? '' : 's'} · ${inr(total)} earned`} /></Rise>
      {rows.length === 0 ? (
        <Rise><Empty icon={Building2} title="No gyms yet" hint="Gyms that sign up with your link show up here. Share it from Home." /></Rise>
      ) : (
        <>
          <Rise>
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gyment-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search gyms" aria-label="Search gyms" className="w-full h-11 pl-10 pr-3 rounded-2xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[14px] text-gyment-text outline-none focus:border-primary" />
            </div>
            <div className="mt-2.5 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
              {FILTERS.map((f) => {
                const n = f.key === 'all' ? rows.length : rows.filter((r) => r.state === f.key).length;
                const on = filter === f.key;
                return (
                  <button key={f.key} type="button" onClick={() => setFilter(f.key)} className={`relative shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold cursor-pointer ${on ? 'text-white' : 'text-gyment-muted bg-gyment-text/[0.05]'}`}>
                    {on && <motion.span layoutId="dealer-gym-filter" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
                    <span className="relative">{f.label} {n}</span>
                  </button>
                );
              })}
            </div>
          </Rise>
          <Rise>
            {list.length === 0 ? (
              <p className="m-0 py-8 text-center text-[13.5px] text-gyment-muted">No gyms match.</p>
            ) : (
              <div className="space-y-2.5">
                {list.map((g) => (
                  <div key={g.gymId} className="rounded-[20px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] p-4">
                    <div className="flex items-start gap-3">
                      <span className="w-10 h-10 shrink-0 rounded-xl app-sidebar-surface text-white font-bold flex items-center justify-center">{g.name.charAt(0).toUpperCase()}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[14.5px] font-semibold text-gyment-text truncate">{g.name}</span>
                          <span className={`shrink-0 h-6 px-2 rounded-full text-[11px] font-semibold inline-flex items-center ${STATE_LOOK[g.state].cls}`}>{STATE_LOOK[g.state].label}</span>
                        </div>
                        <div className="text-[12.5px] text-gyment-muted truncate">
                          {[g.city, g.planName].filter(Boolean).join(' · ')}
                          {g.endsOn && g.state !== 'expired' ? ` · ${g.state === 'trial' ? 'trial ends' : 'renews'} ${fmtDay(g.endsOn)}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[14px] font-bold tabular-nums text-gyment-text">{inr(g.earned)}</div>
                        <div className="text-[11px] text-gyment-muted">earned</div>
                      </div>
                    </div>
                    {g.ownerPhone && (
                      <div className="mt-3 flex gap-2">
                        <a href={`https://wa.me/91${g.ownerPhone.slice(-10)}`} target="_blank" rel="noreferrer" className="flex-1 h-9 rounded-xl bg-[#25D366]/12 !text-[#128c4a] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"><WhatsAppIcon className="w-3.5 h-3.5" color="#25D366" /> {g.ownerName?.split(' ')[0] || 'Owner'}</a>
                        <a href={`tel:${g.ownerPhone}`} className="flex-1 h-9 rounded-xl bg-primary/10 !text-primary-dark dark:!text-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"><Phone className="w-3.5 h-3.5" /> Call</a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Rise>
        </>
      )}
    </Stagger>
  );
}
