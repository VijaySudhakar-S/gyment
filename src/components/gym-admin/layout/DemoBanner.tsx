'use client';

import { useSyncExternalStore } from 'react';
import { MonitorPlay, X } from 'lucide-react';
import { tokenStorage } from '@/lib/auth/tokenStorage';

const noop = () => () => {};

/** Shown while a partner is showing the read-only demo gym to an owner. */
export function DemoBanner() {
  const demo = useSyncExternalStore(noop, () => Boolean(tokenStorage.getUser<{ demo?: boolean }>()?.demo), () => false);
  if (!demo) return null;
  const exit = () => {
    tokenStorage.clearSession();
    window.close();
    window.location.assign('/');
  };
  return (
    <div role="status" className="mx-4 sm:mx-6 lg:mx-8 mt-3 flex items-center gap-3 rounded-2xl bg-sky-500/10 ring-1 ring-sky-500/25 px-4 py-2.5">
      <MonitorPlay className="w-5 h-5 shrink-0 text-sky-600" />
      <p className="m-0 flex-1 text-[13.5px] text-gyment-text"><b>Demo gym</b> — look around freely. Changes are switched off in the demo.</p>
      <button type="button" onClick={exit} className="h-8 px-3 rounded-full text-[12.5px] font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-500/10 inline-flex items-center gap-1 cursor-pointer"><X className="w-3.5 h-3.5" /> Close demo</button>
    </div>
  );
}
