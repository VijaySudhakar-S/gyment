'use client';

import { InstallSheet } from '@/components/pwa/InstallSheet';
import { AppBackdrop } from '@/components/layout/AppBackdrop';
import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar } from '@/components/super-admin/sidebar/Sidebar';
import { MobileBottomNav } from '@/components/super-admin/shared/MobileBottomNav';

import { tokenStorage } from '@/lib/auth/tokenStorage';
import { getSuperAdminProfile } from '@/lib/api/superadmin/auth.api';
import { SuperAdminSkeleton } from '@/components/super-admin/shared/SuperAdminSkeleton';

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isLoginPage = pathname === '/super-admin/login';

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(!isLoginPage);

  useEffect(() => {
    if (isLoginPage) return;
    document.title = 'GYMENT — Super Admin';

    let isMounted = true;

    const checkAuth = async () => {
      const token = tokenStorage.getToken();

      if (!token) {
        if (isMounted) {
          setIsAuthenticated(false);
          setIsLoading(false);
          router.replace('/super-admin/login');
        }
        return;
      }

      try {
        // Validate token against backend /api/v1/superadmin/auth/user-details
        const profile = await getSuperAdminProfile();
        if (isMounted) {
          tokenStorage.setUser(profile);
          setIsAuthenticated(true);
          setIsLoading(false);
        }
      } catch {
        // Invalid or expired token
        if (isMounted) {
          tokenStorage.clearSession();
          setIsAuthenticated(false);
          setIsLoading(false);
          router.replace('/super-admin/login');
        }
      }
    };

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, [router, isLoginPage]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isLoading) {
    return <SuperAdminSkeleton />;
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="relative flex min-h-dvh bg-gyment-bg text-gyment-text">
      <AppBackdrop />

      <Sidebar />

      <div className="relative flex-1 min-w-0 flex flex-col pb-28 md:pb-0">
        {children}
        <MobileBottomNav />
      </div>
      <InstallSheet title="Get GYMENT Admin" body="Check gyms, subscriptions and payments from your home screen." />
    </div>
  );
}
