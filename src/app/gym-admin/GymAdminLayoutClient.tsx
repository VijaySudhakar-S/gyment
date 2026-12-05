'use client';

import { AppBackdrop } from '@/components/layout/AppBackdrop';
import React, { useEffect } from 'react';
import { GymAdminProvider } from '@/context/GymAdminContext';
import { GymAdminSidebar } from '@/components/gym-admin/layout/GymAdminSidebar';
import { GymAdminBottomNav } from '@/components/gym-admin/layout/GymAdminBottomNav';
import { ComparePlansModal } from '@/components/gym-admin/shared/ComparePlansModal';
import { BillingBanner } from '@/components/gym-admin/layout/BillingBanner';

export function GymAdminLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    document.title = 'GYMENT — Owner Dashboard';
  }, []);

  return (
    <GymAdminProvider>
      <div className="relative flex min-h-dvh bg-gyment-bg text-gyment-text">
        <AppBackdrop />

        <GymAdminSidebar />

        <div className="relative flex-1 min-w-0 flex flex-col pb-28 md:pb-0">
          <BillingBanner />
          {children}
          <GymAdminBottomNav />
        </div>

        {/* Global Modals */}
        <ComparePlansModal />
      </div>
    </GymAdminProvider>
  );
}
