'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, Search, UserPlus, X } from 'lucide-react';
import { checkinApi } from '@/lib/api/gymadmin/checkin.api';
import { fmtDate, fmtMoney, initials2 } from '@/lib/formatters';
import type { CheckInCandidate } from '@/types/checkin';

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

interface Props {
  /** Check in by member id; resolves true on success */
  onCheckIn: (m: CheckInCandidate) => Promise<boolean>;
  onUndo: (m: CheckInCandidate) => Promise<boolean>;
  /** A scanned member card (barcode scanner types it into the box) */
  onScan: (token: string) => Promise<boolean>;
  /** Bumped by the page after any check-in so results refresh */
  version: number;
}

/**
 * The front-desk box: type a name, mobile or member code (or scan a member card),
 * see straight away who can come in, and check them in with Enter.
 */
export function CheckInSearch({ onCheckIn, onUndo, onScan, version }: Props) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<CheckInCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  // debounced search: cancel the request in flight, reuse recent answers
  const cache = useRef(new Map<string, { at: number; items: CheckInCandidate[] }>());
  useEffect(() => {
    cache.current.clear(); // something changed (check-in / undo)
  }, [version]);
  useEffect(() => {
    const text = q.trim().toLowerCase();
    if (text.startsWith('gyment-mq:')) return;
    const id = ++seq.current;
    const tooShort = !text || (/^\d+$/.test(text) ? text.length < 3 : text.replace(/\s/g, '').length < 2);
    if (tooShort) {
      const t0 = setTimeout(() => { setItems([]); setError(''); setLoading(false); }, 0);
      return () => clearTimeout(t0);
    }
    const hit = cache.current.get(text);
    if (hit && Date.now() - hit.at < 15_000) {
      const t1 = setTimeout(() => { setItems(hit.items); setActive(0); setError(''); setLoading(false); }, 0);
      return () => clearTimeout(t1);
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await checkinApi.search(text, ctrl.signal);
        if (id !== seq.current) return;
        const list = r.data ?? [];
        cache.current.set(text, { at: Date.now(), items: list });
        setItems(list);
        setActive(0);
        setError('');
      } catch (e) {
        if (id === seq.current && !ctrl.signal.aborted) setError((e as Error).message || 'Search failed');
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, version]);

  // scanner input: a whole token arrives at once
  useEffect(() => {
    const text = q.trim();
    if (!/^GYMENT-MQ:v1:[A-Za-z0-9-]+:[A-Za-z0-9_-]{10,}$/.test(text)) return;
    const t = setTimeout(async () => {
      setBusy('scan');
      await onScan(text);
      setBusy(null);
      setQ('');
      input.current?.focus();
    }, 120);
    return () => clearTimeout(t);
  }, [q, onScan]);

  const run = async (m: CheckInCandidate) => {
    if (m.state !== 'ready' || busy) return;
    setBusy(m.id);
    const okDone = await onCheckIn(m);
    setBusy(null);
    if (okDone) {
      setQ('');
      setItems([]);
      input.current?.focus();
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(items.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' && items[active]) { e.preventDefault(); run(items[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  // "/" focuses the search from anywhere on the page
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const scanning = busy === 'scan';

  const [open, setOpen] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={box} className="relative">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400 pointer-events-none" />
        <input
          ref={input}
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder="Name, mobile or member code"
          aria-label="Find a member to check in"
          className="w-full h-14 sm:h-16 pl-12 pr-24 rounded-2xl border-2 border-primary/25 shadow-[0_10px_30px_-20px_rgba(31,137,84,0.55)] bg-white dark:bg-white/[0.04] text-[16px] text-gyment-text placeholder:text-gyment-muted/70 outline-none focus:border-primary focus:shadow-[0_0_0_4px_rgba(47,174,104,0.14)] transition-[border-color,box-shadow]"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {(loading || scanning) && <Loader2 className="w-4 h-4 animate-spin text-gyment-muted" />}
          {q ? (
            <button type="button" aria-label="Clear" onClick={() => { setQ(''); input.current?.focus(); }} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:bg-primary/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex h-6 px-2 items-center rounded-md border border-stone-200 text-[11px] text-stone-400">/</kbd>
          )}
        </span>
      </div>


      <AnimatePresence initial={false}>
        {open && q.trim().length >= 2 && !q.trim().startsWith('GYMENT-MQ:') && (
          <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-0 right-0 top-full z-30 m-0 mt-2 p-0 list-none rounded-2xl border border-gyment-text/[0.08] overflow-hidden divide-y divide-gyment-text/[0.06] bg-white dark:bg-[#18201b] shadow-[0_24px_48px_-16px_rgba(20,48,31,0.28)] max-h-[420px] overflow-y-auto">
            {error && <li className="px-4 py-4 text-[13px] text-danger">{error}</li>}
            {!error && !loading && !items.length && (
              <li className="px-4 py-6 text-center text-[13.5px] text-gyment-muted">
                No member matches “{q.trim()}”.{' '}
                <Link href="/gym-admin/members?add=1" className="inline-flex items-center gap-1 font-semibold text-[#1f8954]">
                  <UserPlus className="w-4 h-4" /> Add new member
                </Link>
              </li>
            )}
            {items.map((m, i) => (
              <li
                key={m.id}
                onMouseEnter={() => setActive(i)}
                className={`px-4 py-3 flex flex-wrap sm:flex-nowrap items-center gap-3 ${i === active ? 'bg-primary/[0.06]' : ''}`}
              >
                <span className={`w-10 h-10 rounded-full flex items-center justify-center text-[14px] font-semibold shrink-0 ${m.state === 'blocked' ? 'bg-red-50 text-red-600' : 'bg-primary/10 text-primary-dark'}`}>{initials2(m.name, '?')}</span>
                <div className="min-w-0 flex-1">
                  <Link href={`/gym-admin/members/${m.id}`} className="text-[14.5px] font-semibold text-gyment-text hover:underline">{m.name}</Link>
                  <div className="text-[12.5px] text-gyment-muted truncate">
                    {m.memberCode} · {m.phone}
                    {m.plan && <> · {m.plan}{m.daysLeft != null && <span className={m.daysLeft <= 7 ? 'text-amber-700 font-medium' : ''}> ({m.daysLeft} day{m.daysLeft === 1 ? '' : 's'} left)</span>}</>}
                  </div>
                </div>
                {m.dues > 0 && <span className="h-6 px-2 rounded-md bg-red-50 text-red-600 text-[12px] font-semibold inline-flex items-center shrink-0">{fmtMoney(m.dues)} due</span>}
                <div className="shrink-0 ml-auto">
                  {m.state === 'ready' && (
                    <button type="button" onClick={() => run(m)} disabled={!!busy} className="h-10 px-5 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60">
                      {busy === m.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Check in
                    </button>
                  )}
                  {m.state === 'in' && (
                    <span className="h-10 pl-3 pr-1.5 rounded-xl bg-primary/10 text-primary-dark text-[13px] font-semibold inline-flex items-center gap-2">
                      <Check className="w-4 h-4" /> In at {timeOf(m.checkedInAt!)}
                      <button type="button" onClick={async () => { setBusy(m.id); await onUndo(m); setBusy(null); }} className="h-7 px-2 rounded-lg text-[12px] font-medium text-gyment-muted hover:text-danger hover:bg-white cursor-pointer">Undo</button>
                    </span>
                  )}
                  {m.state === 'blocked' && (
                    <span className="inline-flex items-center gap-2">
                      <span className="text-[12.5px] font-medium text-red-600">{m.reason}</span>
                      <Link href={`/gym-admin/members/${m.id}`} className="h-10 px-4 rounded-xl border border-gyment-text/10 text-[13px] font-semibold text-gyment-text inline-flex items-center hover:bg-gyment-text/[0.03]">
                        {m.reason?.startsWith('Plan ended') || m.reason === 'No plan' ? 'Renew' : 'Open'}
                      </Link>
                    </span>
                  )}
                </div>
                {m.state === 'blocked' && m.endDate && m.reason?.startsWith('Plan ended') && <span className="sr-only">Ended {fmtDate(m.endDate)}</span>}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
