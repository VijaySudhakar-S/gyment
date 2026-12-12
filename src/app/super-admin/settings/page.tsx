'use client';

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { Building2, CreditCard, KeyRound, UserPlus, UserRound, type LucideIcon } from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { FormSkeleton } from '@/components/shared/skeletons';
import { modalPrimaryBtn } from '@/components/shared/ModalShell';
import { settingsApi, type SettingsData } from '@/lib/api/superadmin/settings.api';
import type { SettingsTab } from '@/types/superAdminUi';
import { AccountSection } from '@/components/super-admin/settings/AccountSection';
import { PasswordSection } from '@/components/super-admin/settings/PasswordSection';
import { BillingSection } from '@/components/super-admin/settings/BillingSection';
import { BusinessSection } from '@/components/super-admin/settings/BusinessSection';
import { SignupSection } from '@/components/super-admin/settings/SignupSection';

const TABS: { key: SettingsTab; label: string; hint: string; icon: LucideIcon }[] = [
  { key: 'account', label: 'My account', hint: 'Name, email and mobile', icon: UserRound },
  { key: 'password', label: 'Password', hint: 'Change your password', icon: KeyRound },
  { key: 'billing', label: 'Billing & payments', hint: 'Grace period and how gyms pay you', icon: CreditCard },
  { key: 'business', label: 'Business details', hint: 'Shown on invoices', icon: Building2 },
  { key: 'signup', label: 'Sign-ups', hint: 'Free trial for new gyms', icon: UserPlus },
];

/* ───────── small building blocks ───────── */

/* ───────── sections ───────── */

/* ───────── page ───────── */

export default function SettingsPage() {
  const { message } = App.useApp();
  const [tab, setTab] = useState<SettingsTab>('account');
  const { data, loading, error, reload, setData: patch } = useApi(() => settingsApi.get(), []);
  const setData = (d: SettingsData) => patch(() => d);

  useEffect(() => {
    if (error) message.error(error.message || 'Could not load settings');
  }, [error, message]);

  useEffect(() => {
    // deep link: /super-admin/settings#billing
    const h = window.location.hash.slice(1) as SettingsTab;
    if (TABS.some((t) => t.key === h)) setTimeout(() => setTab(h), 0);
  }, []);

  const choose = (t: SettingsTab) => {
    setTab(t);
    window.history.replaceState(null, '', `#${t}`);
  };

  return (
    <>
      <Topbar title="Settings" subtitle="Your account, billing rules and the details printed on invoices." />
      <main className="w-full max-w-[1100px] px-4 sm:px-6 lg:px-8 pt-1 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-5 lg:gap-8 items-start">
          {/* Section nav: list on desktop, scrollable pills on mobile */}
          <nav aria-label="Settings sections" className="lg:sticky lg:top-24">
            <ul className="m-0 p-0 list-none flex lg:flex-col gap-1.5 overflow-x-auto [scrollbar-width:none] -mx-4 px-4 lg:mx-0 lg:px-0">
              {TABS.map((t) => {
                const active = t.key === tab;
                const Icon = t.icon;
                return (
                  <li key={t.key} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => choose(t.key)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative w-full flex items-center gap-3 text-left rounded-xl px-3 py-2.5 lg:py-3 cursor-pointer transition-colors ${active ? 'text-gyment-text' : 'text-gyment-muted hover:text-gyment-text hover:bg-primary/[0.04]'}`}
                    >
                      {active && <motion.span layoutId="settings-nav" transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-xl g-glass border border-primary/20" />}
                      <span className={`relative w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-primary text-white' : 'bg-primary/[0.07] text-primary-dark dark:text-primary'}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="relative min-w-0">
                        <span className="block text-[13.5px] font-semibold whitespace-nowrap">{t.label}</span>
                        <span className="hidden lg:block text-[11.5px] text-gyment-muted truncate">{t.hint}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="min-w-0">
            {loading && !data ? (
              <div className="g-card p-6">
                <FormSkeleton fields={4} columns={2} />
              </div>
            ) : !data ? (
              <div className="g-card p-10 text-center">
                <div className="text-[14px] font-medium text-gyment-text">Couldn’t load settings</div>
                <button type="button" onClick={reload} className={`${modalPrimaryBtn} mt-3`}>
                  Try again
                </button>
              </div>
            ) : (
              <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                {tab === 'account' && <AccountSection data={data} onSaved={setData} />}
                {tab === 'password' && <PasswordSection />}
                {tab === 'billing' && <BillingSection data={data} onSaved={(b) => setData({ ...data, billing: b })} />}
                {tab === 'business' && <BusinessSection data={data} onSaved={setData} />}
                {tab === 'signup' && <SignupSection data={data} onSaved={setData} />}
              </motion.div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
