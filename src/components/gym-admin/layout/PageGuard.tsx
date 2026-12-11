'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useGymRole } from '@/hooks/useGymRole';
import { usePermissions } from '@/hooks/usePermissions';
import { OWNER_ONLY_ROUTES, routeAllowed } from './navigation';

/** Stops staff from opening a page they aren't allowed to (even by typing the address). */
export function PageGuard({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? '/dashboard';
  const router = useRouter();
  const { role } = useGymRole();
  const perm = usePermissions();
  // Trainers have their own app
  useEffect(() => {
    if (role === 'TRAINER') router.replace('/trainer');
  }, [role, router]);
  if (role === 'TRAINER') return null;
  if (!role || role === 'GYM_ADMIN') return <>{children}</>;
  if (!perm.ready) return <>{children}</>; // the API refuses anyway; avoid a blank flash
  if (routeAllowed(path, role, perm)) return <>{children}</>;
  return (
    <main className="flex-1 flex items-center justify-center px-6 py-24">
      <div className="g-card max-w-md w-full p-8 text-center">
        <span className="mx-auto w-14 h-14 rounded-2xl bg-gyment-text/[0.05] text-gyment-muted flex items-center justify-center"><Lock className="w-6 h-6" /></span>
        <h1 className="m-0 mt-4 text-[19px] font-semibold text-gyment-text">Restricted by your gym owner</h1>
        <p className="m-0 mt-1.5 text-[14px] text-gyment-muted">
          {OWNER_ONLY_ROUTES.some((r) => path === r || path.startsWith(r + '/'))
            ? 'This page is only for the gym owner.'
            : 'Your gym owner hasn’t turned this on for your login. Ask them to allow it in Settings → Staff permissions.'}
        </p>
        <Link href="/attendance" className="mt-5 inline-flex h-11 px-6 rounded-full bg-primary !text-white text-[14px] font-semibold items-center">Go to Check-in</Link>
      </div>
    </main>
  );
}
