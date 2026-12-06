'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Building2, CreditCard, SlidersHorizontal, UserCircle2 } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { AccountSection, PasswordSection, ProfileSection, RulesSection, SubscriptionSection } from '@/components/gym-admin/settings-page/SettingsSections';
import { useGymRole } from '@/hooks/useGymRole';
import { SettingsSkeleton } from '@/components/gym-admin/settings-page/SettingsKit';

type Tab = 'gym' | 'account' | 'subscription' | 'rules';

/** Settings: gym profile, my account, GYMENT subscription, rules. Owner-only parts are read-only for staff. */
export default function SettingsPage() {
  const { isAdmin, role } = useGymRole();
  const router = useRouter();
  const tabs: { key: Tab; label: string; icon: React.ElementType; ownerOnly?: boolean }[] = [
    { key: 'gym', label: 'Gym profile', icon: Building2 },
    { key: 'account', label: 'My account', icon: UserCircle2 },
    { key: 'subscription', label: 'Subscription', icon: CreditCard, ownerOnly: true },
    { key: 'rules', label: 'Rules', icon: SlidersHorizontal },
  ];
  const visible = tabs.filter((t) => !t.ownerOnly || isAdmin);
  const [tab, setTab] = useState<Tab>('gym');

  // open the tab named in ?tab= (read after mount so server and client render the same)
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab') as Tab | null;
    if (t && ['gym', 'account', 'subscription', 'rules'].includes(t)) setTab(t);
  }, []);

  useEffect(() => {
    if (role && tab === 'subscription' && !isAdmin) setTab('gym');
  }, [tab, isAdmin, role]);

  const go = (t: Tab) => {
    setTab(t);
    router.replace(`/gym-admin/settings?tab=${t}`, { scroll: false });
  };

  return (
    <>
      <GymAdminTopbar title="Settings" subtitle="Your gym details, your login, your GYMENT plan and a few rules." />
      <main className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12">
        <div className="max-w-[1100px] space-y-4">
          <nav aria-label="Settings sections" className="w-fit max-w-full flex gap-1 overflow-x-auto [scrollbar-width:none] g-card p-1.5 !rounded-2xl">
            {visible.map((t) => {
              const on = tab === t.key;
              return (
                <button key={t.key} type="button" onClick={() => go(t.key)} aria-current={on ? 'page' : undefined} className={`relative shrink-0 flex items-center gap-2 h-10 px-4 rounded-xl text-[13.5px] font-medium cursor-pointer transition-colors ${on ? 'text-primary-dark dark:text-primary' : 'text-gyment-muted hover:text-gyment-text'}`}>
                  {on && <motion.span layoutId="settings-tab" transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-xl bg-primary/10" />}
                  <t.icon className="relative w-4 h-4" />
                  <span className="relative whitespace-nowrap">{t.label}</span>
                </button>
              );
            })}
          </nav>

          {!role ? <SettingsSkeleton /> : (
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-4 min-w-0">
            {tab === 'gym' && (
              <>
                <ProfileSection canEdit={isAdmin} />
              </>
            )}
            {tab === 'account' && (
              <>
                <AccountSection />
                <PasswordSection />
              </>
            )}
            {tab === 'subscription' && isAdmin && <SubscriptionSection />}
            {tab === 'rules' && <RulesSection canEdit={isAdmin} />}
          </motion.div>
          )}
        </div>
      </main>
    </>
  );
}
