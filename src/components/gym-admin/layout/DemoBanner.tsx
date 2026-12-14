'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { MonitorPlay, Repeat, X } from 'lucide-react';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { closeDemo } from '@/lib/demo/client';

const noop = () => () => {};

/** Shown while a partner is showing their demo gym to an owner. */
export function DemoBanner() {
  const role = useSyncExternalStore(noop, () => {
    const u = tokenStorage.getUser<{ demo?: boolean; role?: string }>();
    return u?.demo ? (u.role ?? 'GYM_ADMIN') : null;
  }, () => null);
  if (!role) return null;
  // what's worth trying first, for whoever is "signed in"
  const tip = role === 'RECEPTIONIST' ? 'Try: check in a member, add a new member, collect a due.' : 'Try: add a member, record a payment, open Analytics.';
  const exit = () => {
    closeDemo();
    window.close();
    window.location.assign('/');
  };
  return (
    <div role="status" className="mx-4 sm:mx-6 lg:mx-8 mt-3 flex items-center gap-3 rounded-2xl bg-[#2fae68]/10 ring-1 ring-[#2fae68]/25 px-4 py-2">
      <MonitorPlay className="w-5 h-5 shrink-0 text-[#1f8954]" />
      <p className="m-0 flex-1 min-w-0 text-[13px] text-gyment-text truncate"><b>Demo</b><span className="hidden sm:inline"> — {tip}</span></p>
      <Link href="/demo/roles" className="h-8 px-3 rounded-full bg-[#2fae68] hover:bg-[#1f8954] !text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Repeat className="w-3.5 h-3.5" /> Switch login</Link>
      <button type="button" onClick={exit} aria-label="Close demo" className="h-8 px-2.5 rounded-full text-[12.5px] font-semibold text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05] inline-flex items-center gap-1 cursor-pointer"><X className="w-3.5 h-3.5" /><span className="hidden sm:inline">Close</span></button>
    </div>
  );
}
