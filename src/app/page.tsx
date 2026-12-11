'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { tokenStorage } from '@/lib/auth/tokenStorage';

/** App start (also the installed PWA's start page): send each login to its own home. */
export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    const token = tokenStorage.getToken();
    const role = tokenStorage.getUser<{ role?: string; userType?: string }>()?.role;
    if (!token) router.replace('/login');
    else if (role === 'SUPER_ADMIN') router.replace('/super-admin');
    else if (role === 'TRAINER') router.replace('/trainer');
    else router.replace('/dashboard');
  }, [router]);
  return <div className="min-h-dvh bg-gyment-bg" />;
}
