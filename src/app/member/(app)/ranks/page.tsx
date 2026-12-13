'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { EyeOff, Trophy } from 'lucide-react';
import { memberAppApi } from '@/lib/api/member/memberApp.api';
import { Empty, MHeader, Rise, Stagger, fmtDay } from '@/components/member/MemberKit';
import type { MemberLeaderRow, MemberLeaderboard } from '@/types/memberApp';

const MEDAL = ['🥇', '🥈', '🥉'];
const initials = (n: string) => n.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** This month's leaderboard by check-in days. */
export default function MemberRanksPage() {
  const [v, setV] = useState<MemberLeaderboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    memberAppApi.leaderboard().then(setV).catch((e) => setError((e as Error).message));
  }, []);

  if (error) return <Empty icon={Trophy} title="Couldn’t load the leaderboard" hint={error} />;
  if (!v) return <div className="space-y-3 animate-pulse"><div className="h-8 w-1/2 rounded-xl bg-gyment-text/[0.06]" /><div className="h-40 rounded-[26px] bg-gyment-text/[0.05]" />{[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-2xl bg-gyment-text/[0.05]" />)}</div>;

  const podium = v.top.slice(0, 3);
  const rest = v.top.slice(3);
  const meInTop = v.top.some((r) => r.me);

  return (
    <Stagger className="space-y-4">
      <Rise><MHeader title="Leaderboard" subtitle={`${fmtDay(`${v.month}-15`, { month: 'long' })} · most days at the gym`} /></Rise>

      {v.top.length === 0 ? (
        <Rise><Empty icon={Trophy} title="No one yet this month" hint="Check in today and take the top spot!" /></Rise>
      ) : (
        <>
          <Rise>
            <div className="relative overflow-hidden rounded-[26px] app-sidebar-surface px-4 pt-6 pb-4 text-white">
              <div className="flex items-end justify-center gap-3">
                {[1, 0, 2].map((idx) => {
                  const r = podium[idx];
                  if (!r) return <div key={idx} className="w-24" />;
                  const h = idx === 0 ? 'h-24' : idx === 1 ? 'h-16' : 'h-12';
                  return (
                    <motion.div key={idx} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + (idx === 0 ? 0.3 : idx === 1 ? 0.15 : 0), type: 'spring', stiffness: 180, damping: 18 }} className="w-24 flex flex-col items-center">
                      <motion.div animate={idx === 0 ? { y: [0, -4, 0] } : {}} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} className="text-[26px] leading-none">{MEDAL[idx]}</motion.div>
                      <span className={`mt-1 w-12 h-12 rounded-full flex items-center justify-center text-[15px] font-bold ${r.me ? 'bg-white text-[#14532d]' : 'bg-white/20'}`}>{initials(r.name)}</span>
                      <div className="mt-1.5 w-full text-center text-[12.5px] font-semibold truncate">{r.me ? 'You' : r.name}</div>
                      <div className="text-[11.5px] text-white/75">{r.days} days</div>
                      <div className={`mt-2 w-full ${h} rounded-t-2xl bg-white/15`} />
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </Rise>

          {rest.length > 0 && (
            <Rise>
              <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
                {rest.map((r, i) => <Row key={`${r.rank}-${r.name}`} r={r} i={i} />)}
              </div>
            </Rise>
          )}
        </>
      )}

      {v.me && !meInTop && (
        <Rise>
          <div className="g-card !rounded-[22px] !border-[#2fae68]/40">
            <Row r={v.me} i={0} />
          </div>
          <p className="m-0 mt-2 px-1 text-[12.5px] text-gyment-muted">{v.me.days ? 'Keep checking in to climb up!' : 'Check in today to get on the board.'}</p>
        </Rise>
      )}

      {v.hidden && (
        <Rise>
          <div className="flex items-start gap-2 rounded-2xl bg-gyment-text/[0.04] px-4 py-3 text-[12.5px] text-gyment-muted">
            <EyeOff className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Others can’t see you here. You can change this in <Link href="/member/me" className="font-semibold !text-primary-dark">Me</Link>.</span>
          </div>
        </Rise>
      )}
    </Stagger>
  );
}

function Row({ r, i }: { r: MemberLeaderRow; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} className={`flex items-center gap-3 px-4 py-3 ${r.me ? 'bg-[#2fae68]/[0.07]' : ''}`}>
      <span className="w-7 text-center text-[14px] font-bold tabular-nums text-gyment-muted">{r.rank || '—'}</span>
      <span className={`w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold ${r.me ? 'bg-[#2fae68] text-white' : 'bg-gyment-text/[0.06] text-gyment-text'}`}>{initials(r.name)}</span>
      <span className="flex-1 min-w-0 truncate text-[14.5px] font-semibold text-gyment-text">{r.me ? `You (${r.name})` : r.name}</span>
      <span className="text-[13px] tabular-nums text-gyment-muted">{r.days} day{r.days === 1 ? '' : 's'}</span>
    </motion.div>
  );
}
