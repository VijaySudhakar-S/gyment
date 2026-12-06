'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { ModalShell } from '@/components/shared/ModalShell';
import { checkinApi } from '@/lib/api/gymadmin/checkin.api';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { fmtDate, fmtMoney, initials2 } from '@/lib/formatters';
import type { CheckInCandidate } from '@/types/checkin';
import type { MemberPeriod, MemberProfile } from '@/types/memberships';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Member owes money on this period → open the Collect form */
  onCollect: (memberId: string, period: MemberPeriod) => void;
  /** Nothing owed → open Renew for this member */
  onRenew: (member: MemberProfile) => void;
}

/** Record payment: find any member, then collect their dues or renew their plan. */
export function RecordPaymentModal({ open, onClose, onCollect, onRenew }: Props) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<CheckInCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<MemberProfile | null>(null);
  const [loadingMember, setLoadingMember] = useState<string | null>(null);
  const [was, setWas] = useState(false);
  const seq = useRef(0);

  if (open !== was) {
    setWas(open);
    if (open) {
      setQ('');
      setItems([]);
      setPicked(null);
    }
  }

  useEffect(() => {
    const text = q.trim();
    const id = ++seq.current;
    if (text.length < 2) {
      const t0 = setTimeout(() => setItems([]), 0);
      return () => clearTimeout(t0);
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await checkinApi.search(text, ctrl.signal);
        if (id === seq.current) setItems(r.data ?? []);
      } catch {
        /* ignore */
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const pick = async (m: CheckInCandidate) => {
    setLoadingMember(m.id);
    try {
      const r = await membersApi.getProfile(m.id);
      if (r.data) setPicked(r.data);
    } finally {
      setLoadingMember(null);
    }
  };

  const dues = picked ? [...picked.periods].reverse().filter((p) => p.balance > 0) : [];

  return (
    <ModalShell open={open} onClose={onClose} title="Record payment" subtitle={picked ? picked.name : 'Who is paying?'} width={480}>
      {!picked ? (
        <div className="pb-1">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gyment-muted" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, mobile or member code" aria-label="Find member" className="w-full h-11 pl-10 pr-10 rounded-xl border border-primary/20 bg-white dark:bg-white/[0.04] text-[14px] outline-none focus:border-primary" />
            {loading && <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-gyment-muted" />}
          </div>
          <ul className="m-0 mt-2 p-0 list-none max-h-[320px] overflow-y-auto">
            {items.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => pick(m)} className="w-full flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-primary/[0.05] text-left cursor-pointer">
                  <span className="w-9 h-9 rounded-full bg-primary/10 text-primary-dark flex items-center justify-center text-[13px] font-semibold shrink-0">{initials2(m.name, '?')}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-medium text-gyment-text truncate">{m.name}</span>
                    <span className="block text-[12px] text-gyment-muted truncate">{m.memberCode} · {m.plan ?? 'No plan'}</span>
                  </span>
                  {loadingMember === m.id ? <Loader2 className="w-4 h-4 animate-spin text-gyment-muted" /> : m.dues > 0 ? <span className="text-[13px] font-semibold text-danger tabular-nums">{fmtMoney(m.dues)} due</span> : <span className="text-[12px] text-gyment-muted">No dues</span>}
                </button>
              </li>
            ))}
            {q.trim().length >= 2 && !loading && !items.length && <li className="py-6 text-center text-[13px] text-gyment-muted">No member found.</li>}
          </ul>
        </div>
      ) : dues.length ? (
        <div className="pb-1 space-y-2">
          <p className="m-0 text-[13px] text-gyment-muted">Pick what they are paying for:</p>
          {dues.map((p) => (
            <button key={p.id} type="button" onClick={() => onCollect(picked.id, p)} className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-gyment-text/[0.08] hover:border-primary hover:bg-primary/[0.04] text-left cursor-pointer">
              <span>
                <span className="block text-[14px] font-semibold text-gyment-text">{p.plan.name}</span>
                <span className="block text-[12px] text-gyment-muted">{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</span>
              </span>
              <span className="text-[15px] font-semibold text-danger tabular-nums">{fmtMoney(p.balance)}</span>
            </button>
          ))}
          <button type="button" onClick={() => setPicked(null)} className="pt-1 text-[12.5px] font-semibold text-gyment-muted hover:text-gyment-text cursor-pointer">← Choose another member</button>
        </div>
      ) : (
        <div className="pb-1 text-center">
          <p className="m-0 text-[14px] text-gyment-text font-medium">No dues for {picked.name.split(' ')[0]}.</p>
          <p className="m-0 mt-1 text-[13px] text-gyment-muted">{picked.current ? `${picked.current.plan.name} runs till ${fmtDate(picked.current.endDate)}.` : 'They have no running plan.'}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={() => setPicked(null)} className="h-10 px-4 rounded-xl border border-gyment-text/10 text-[13px] font-semibold cursor-pointer">Back</button>
            <button type="button" onClick={() => onRenew(picked)} className="h-10 px-5 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13px] font-semibold cursor-pointer">Renew plan</button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
