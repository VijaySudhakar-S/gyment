'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { MonitorPlay } from 'lucide-react';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { memberSession } from '@/lib/api/member/memberApp.api';
import { demoPass } from '@/lib/demo/client';

const noop = () => () => {};

/** Demo only: a small pill to switch to another demo login (trainer and member apps). */
export function DemoSwitchPill({ app }: { app: 'staff' | 'member' }) {
  const show = useSyncExternalStore(
    noop,
    () => {
      const pass = demoPass.gymId();
      const gym = app === 'member' ? memberSession.user()?.gymId : tokenStorage.getUser<{ gymId?: string; demo?: boolean }>()?.gymId;
      return Boolean(pass && gym && pass === gym);
    },
    () => false,
  );
  if (!show) return null;
  return (
    <Link
      href="/demo/roles"
      className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+88px)] inline-flex items-center gap-1.5 rounded-full bg-gyment-text text-white dark:bg-white dark:text-[#0f1512] px-3.5 h-8 text-[12px] font-semibold shadow-[0_8px_20px_-8px_rgba(0,0,0,0.5)] !no-underline"
    >
      <MonitorPlay className="w-3.5 h-3.5" /> Demo · Switch login
    </Link>
  );
}
