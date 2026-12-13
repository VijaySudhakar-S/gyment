'use client';

import { ActivitySection } from '@/components/gym-admin/settings-page/ActivitySection';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Building2, CreditCard, History, Lock, ShieldCheck, SlidersHorizontal, UserCircle2 } from 'lucide-react';
import { StaffPermissionsSection } from '@/components/gym-admin/settings-page/StaffPermissionsSection';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { AccountSection, PasswordSection, ProfileSection, RulesSection, SubscriptionSection } from '@/components/gym-admin/settings-page/SettingsSections';
import { useGymRole } from '@/hooks/useGymRole';
import { SettingsSkeleton } from '@/components/gym-admin/settings-page/SettingsKit';

type Tab = 'gym' | 'account' | 'subscription' | 'rules' | 'staff' | 'activity';

/** Settings: gym profile, my account, GYMENT subscription, rules. Owner-only parts are read-only for staff. */
export default function SettingsPage() {
  const { isAdmin, role } = useGymRole();
  const router = useRouter();
  const tabs: { key: Tab; label: string; icon: React.ElementType; ownerOnly?: boolean }[] = [
    { key: 'gym', label: 'Gym profile', icon: Building2, ownerOnly: true },
    { key: 'account', label: 'My account', icon: UserCircle2 },
    { key: 'subscription', label: 'Subscription', icon: CreditCard, ownerOnly: true },
    { key: 'rules', label: 'Rules', icon: SlidersHorizontal, ownerOnly: true },
    { key: 'staff', label: 'Staff permissions', icon: ShieldCheck, ownerOnly: true },
    { key: 'activity', label: 'Activity & data', icon: History, ownerOnly: true },
  ];
  const visible = tabs;
  const [tab, setTab] = useState<Tab>('gym');
  const [seen, setSeen] = useState<Record<Tab, boolean>>({ gym: false, account: false, subscription: false, rules: false, staff: false, activity: false });

  // open the tab named in ?tab= (read after mount so server and client render the same)
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab') as Tab | null;
    if (!t || !['gym', 'account', 'subscription', 'rules', 'staff', 'activity'].includes(t)) return;
    const h = setTimeout(() => {
      setTab(t);
      setSeen((x) => ({ ...x, [t]: true }));
    }, 0);
    return () => clearTimeout(h);
  }, []);

  // staff see every tab; they start on "My account" and owner tabs explain they're restricted
  const staffOnly = !!role && !isAdmin;
  const [picked, setPicked] = useState(false);
  const current: Tab = staffOnly && !picked ? 'account' : tab;

  const go = (t: Tab) => {
    setPicked(true);
    setTab(t);
    setSeen((x) => ({ ...x, [t]: true }));
    router.replace(`/settings?tab=${t}`, { scroll: false });
  };

  return (
    <>
      <GymAdminTopbar title="Settings" subtitle={role && !isAdmin ? 'Your login details.' : 'Your gym details, your login, your GYMENT plan and a few rules.'} />
      <main className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12">
        <div className="w-full space-y-4 g-stagger">
          <nav aria-label="Settings sections" className="w-full flex gap-1 overflow-x-auto [scrollbar-width:none] g-card p-1.5 !rounded-2xl">
            {visible.map((t) => {
              const on = current === t.key;
              return (
                <button key={t.key} type="button" onClick={() => go(t.key)} aria-current={on ? 'page' : undefined} className={`relative shrink-0 lg:flex-1 flex items-center justify-center gap-2 h-11 px-4 rounded-xl text-[13.5px] font-semibold cursor-pointer transition-colors ${on ? 'text-white' : 'text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.04]'}`}>
                  {on && <motion.span layoutId="settings-tab" transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-xl bg-gradient-to-b from-[#2fae68] to-[#1f8954] shadow-[0_8px_18px_-8px_rgba(31,137,84,0.8)]" />}
                  <t.icon className="relative w-4 h-4" />
                  <span className="relative whitespace-nowrap">{t.label}</span>
                  {t.ownerOnly && staffOnly && <Lock className="relative w-3 h-3 opacity-70" />}
                </button>
              );
            })}
          </nav>

          {!role ? <SettingsSkeleton /> : (
          <div className="min-w-0">
            {/* panels stay mounted after the first visit, so switching back is instant and never reloads */}
            <Panel on={current === 'gym'} seen={seen.gym}>{isAdmin ? <ProfileSection canEdit={isAdmin} /> : <OwnerOnly what={tabs.find((t) => t.key === 'gym')!.label} />}</Panel>
            <Panel on={current === 'account'} seen={seen.account || staffOnly}><AccountSection /><PasswordSection /></Panel>
            <Panel on={current === 'subscription'} seen={seen.subscription}>{isAdmin ? <SubscriptionSection /> : <OwnerOnly what={tabs.find((t) => t.key === 'subscription')!.label} />}</Panel>
            <Panel on={current === 'rules'} seen={seen.rules}>{isAdmin ? <RulesSection canEdit={isAdmin} /> : <OwnerOnly what={tabs.find((t) => t.key === 'rules')!.label} />}</Panel>
            <Panel on={current === 'staff'} seen={seen.staff}>{isAdmin ? <StaffPermissionsSection /> : <OwnerOnly what={tabs.find((t) => t.key === 'staff')!.label} />}</Panel>
            <Panel on={current === 'activity'} seen={seen.activity}>{isAdmin ? <ActivitySection /> : <OwnerOnly what={tabs.find((t) => t.key === 'activity')!.label} />}</Panel>
          </div>
          )}
        </div>
      </main>
    </>
  );
}

/** One settings tab: fades and rises in when chosen; hidden (but kept) when not. */
function Panel({ on, seen, children }: { on: boolean; seen: boolean; children: React.ReactNode }) {
  if (!seen && !on) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
      animate={on ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 10, filter: 'blur(4px)' }}
      transition={on ? { duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.05 } : { duration: 0 }}
      className="space-y-4"
      style={{ display: on ? 'block' : 'none' }}
      aria-hidden={!on}
    >
      {children}
    </motion.div>
  );
}

function OwnerOnly({ what }: { what: string }) {
  return (
    <div className="g-card p-8 text-center">
      <span className="mx-auto w-12 h-12 rounded-2xl bg-gyment-text/[0.05] text-gyment-muted flex items-center justify-center"><Lock className="w-5 h-5" /></span>
      <h2 className="m-0 mt-3 text-[16px] font-semibold text-gyment-text">{what} is only for the gym owner</h2>
      <p className="m-0 mt-1 text-[13.5px] text-gyment-muted">Ask your gym owner if something here needs changing.</p>
    </div>
  );
}
