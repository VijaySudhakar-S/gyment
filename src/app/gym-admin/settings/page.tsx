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
  const [seen, setSeen] = useState<Record<Tab, boolean>>({ gym: true, account: false, subscription: false, rules: false });

  // open the tab named in ?tab= (read after mount so server and client render the same)
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab') as Tab | null;
    if (t && ['gym', 'account', 'subscription', 'rules'].includes(t)) {
      setTab(t);
      setSeen((x) => ({ ...x, [t]: true }));
    }
  }, []);

  useEffect(() => {
    if (role && tab === 'subscription' && !isAdmin) setTab('gym');
  }, [tab, isAdmin, role]);

  const go = (t: Tab) => {
    setTab(t);
    setSeen((x) => ({ ...x, [t]: true }));
    router.replace(`/gym-admin/settings?tab=${t}`, { scroll: false });
  };

  return (
    <>
      <GymAdminTopbar title="Settings" subtitle="Your gym details, your login, your GYMENT plan and a few rules." />
      <main className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12">
        <div className="max-w-[1100px] space-y-4 g-stagger">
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
          <div className="min-w-0">
            {/* panels stay mounted after the first visit, so switching back is instant and never reloads */}
            <Panel on={tab === 'gym'} seen={seen.gym}><ProfileSection canEdit={isAdmin} /></Panel>
            <Panel on={tab === 'account'} seen={seen.account}><AccountSection /><PasswordSection /></Panel>
            {isAdmin && <Panel on={tab === 'subscription'} seen={seen.subscription}><SubscriptionSection /></Panel>}
            <Panel on={tab === 'rules'} seen={seen.rules}><RulesSection canEdit={isAdmin} /></Panel>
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
      animate={on ? { opacity: 1, y: 0, filter: 'blur(0px)', display: 'block' } : { opacity: 0, y: 10, filter: 'blur(4px)', transitionEnd: { display: 'none' } }}
      transition={on ? { duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.05 } : { duration: 0 }}
      className="space-y-4"
      aria-hidden={!on}
    >
      {children}
    </motion.div>
  );
}
