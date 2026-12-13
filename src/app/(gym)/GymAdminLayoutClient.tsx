'use client';

import { DemoBanner } from '@/components/gym-admin/layout/DemoBanner';
import { InstallSheet } from '@/components/pwa/InstallSheet';
import { SwitchedToast } from '@/components/gym-admin/layout/SwitchedToast';
import { DeskLock } from '@/components/gym-admin/layout/DeskLock';
import { AppBackdrop } from '@/components/layout/AppBackdrop';
import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup } from 'framer-motion';
import { PageGuard } from '@/components/gym-admin/layout/PageGuard';
import { WelcomeIntro } from '@/components/gym-admin/layout/WelcomeIntro';
import { useGymAdmin } from '@/context/GymAdminContext';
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
          <DemoBanner />
          <BillingBanner />
          <IntroGate><PageGuard>{children}</PageGuard></IntroGate>
          <GymAdminBottomNav />
        </div>

        {/* Global Modals */}
        <ComparePlansModal />
        <InstallSheet />
        <SwitchedToast />
        <DeskLock />
      </div>
    </GymAdminProvider>
  );
}

/** Shows the welcome screen once after login, then mounts the page so it animates in. */
function IntroGate({ children }: { children: React.ReactNode }) {
  const { gymName } = useGymAdmin();
  const [intro, setIntro] = useState<'check' | 'show' | 'done'>('check');
  useEffect(() => {
    const t = setTimeout(() => {
      let want = false;
      try {
        want = sessionStorage.getItem('gyment_intro') === '1';
        sessionStorage.removeItem('gyment_intro');
      } catch {}
      setIntro(want ? 'show' : 'done');
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const finish = useCallback(() => setIntro('done'), []);
  return (
    <LayoutGroup>
      <AnimatePresence>{intro === 'show' && <WelcomeIntro gymName={gymName} onDone={finish} />}</AnimatePresence>
      {/* during the intro the page is laid out (hidden) so the greeting knows where to fly; it remounts after so its own animations play */}
      <div key={intro === 'done' ? 'live' : 'pre'} className="contents" style={intro !== 'done' ? { visibility: 'hidden' } : undefined} aria-hidden={intro !== 'done' || undefined}>
        {children}
      </div>
    </LayoutGroup>
  );
}
