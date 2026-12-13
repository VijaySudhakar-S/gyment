'use client';

import React, { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, Home, Moon, NotebookPen, Sun, UserRound, Wallet, type LucideIcon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { AppBackdrop } from '@/components/layout/AppBackdrop';
import { dealerApi, dealerSession } from '@/lib/api/dealer/dealer.api';
import { InstallAppButton } from '@/components/member/InstallAppButton';
import type { DealerHome } from '@/types/dealer';

const noop = () => () => {};

interface Ctx {
  home: DealerHome | null;
  error: string | null;
  reload: () => Promise<void>;
}
const DealerContext = createContext<Ctx>({ home: null, error: null, reload: async () => {} });
export const useDealer = () => useContext(DealerContext);

export function dealerSignOut() {
  dealerSession.clear();
  window.location.assign('/dealer/login');
}

/** Partner app frame: top bar, page, floating bottom tabs. */
export function DealerShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const signedIn = useSyncExternalStore(noop, () => Boolean(dealerSession.token()), () => true);
  useEffect(() => {
    if (!signedIn) router.replace('/dealer/login');
  }, [signedIn, router]);

  const [home, setHome] = useState<DealerHome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setHome(await dealerApi.home());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    const t = setTimeout(() => void reload(), 0);
    const onVis = () => document.visibilityState === 'visible' && void reload();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reload, signedIn]);

  const path = usePathname() || '/dealer';
  if (!signedIn) return <div className="min-h-dvh bg-gyment-bg" />;
  return (
    <DealerContext.Provider value={{ home, error, reload }}>
      <div className="relative min-h-dvh bg-gyment-bg text-gyment-text">
        <AppBackdrop />
        <TopBar />
        <main className="relative mx-auto w-full max-w-xl px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] pt-1">
          <AnimatePresence mode="wait">
            <motion.div key={path} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
        <BottomTabs />
      </div>
    </DealerContext.Provider>
  );
}

function TopBar() {
  const { home } = useDealer();
  const { isDark, toggleTheme } = useTheme();
  // transparent at the top; a frosted background only after scrolling
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', on, { passive: true });
    const t = setTimeout(on, 0);
    return () => {
      window.removeEventListener('scroll', on);
      clearTimeout(t);
    };
  }, []);
  const saved = useSyncExternalStore(noop, () => dealerSession.user()?.name ?? '', () => '');
  const name = home?.name ?? saved;
  return (
    <header className={`sticky top-0 z-30 transition-[background-color,box-shadow,backdrop-filter] duration-300 ${scrolled ? 'bg-gyment-bg/75 backdrop-blur-xl shadow-[0_6px_20px_-14px_rgba(0,0,0,0.35)]' : 'bg-transparent'}`}>
      <div className="mx-auto max-w-xl px-4 pt-[calc(0.6rem+env(safe-area-inset-top,0px))] pb-2.5 flex items-center gap-3">
        <span className="w-10 h-10 shrink-0 rounded-xl bg-white dark:bg-white/[0.08] border border-gyment-text/[0.06] shadow-sm flex items-center justify-center overflow-hidden">
          <Image src="/gymentLogo-mark.avif" alt="Gyment" width={28} height={28} className="w-7 h-7 object-contain" priority />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14.5px] font-semibold text-gyment-text">{name || ' '}</div>
          <div className="text-[11.5px] text-gyment-muted">Gyment partner{home ? ` · ${home.level.label}` : ''}</div>
        </div>
        <InstallAppButton guideKey="gyment_partner_install_guide" hint="Add the partner app to your home screen — open your earnings and share your link in one tap." />
        <motion.button type="button" onClick={toggleTheme} whileTap={{ scale: 0.9, rotate: -20 }} aria-label={isDark ? 'Light mode' : 'Dark mode'} className="w-10 h-10 rounded-full flex items-center justify-center text-gyment-text bg-gyment-text/[0.05] hover:bg-gyment-text/[0.09] cursor-pointer">
          {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </motion.button>
      </div>
    </header>
  );
}

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/dealer', label: 'Home', icon: Home },
  { href: '/dealer/gyms', label: 'Gyms', icon: Building2 },
  { href: '/dealer/earnings', label: 'Earnings', icon: Wallet },
  { href: '/dealer/leads', label: 'Leads', icon: NotebookPen },
  { href: '/dealer/me', label: 'Me', icon: UserRound },
];
const isActive = (path: string, href: string) => (href === '/dealer' ? path === '/dealer' : path === href || path.startsWith(href + '/'));

function BottomTabs() {
  const path = usePathname() || '/dealer';
  return (
    <nav aria-label="Partner" className="fixed inset-x-0 z-40 bottom-[calc(0.9rem+env(safe-area-inset-bottom,0px))] flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-full p-1.5 app-sidebar-surface shadow-[0_16px_36px_-14px_rgba(31,137,84,0.7)]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const on = isActive(path, t.href);
          return (
            <Link key={t.href} href={t.href} aria-label={t.label} aria-current={on ? 'page' : undefined} className={`relative flex items-center justify-center h-12 rounded-full transition-colors active:scale-95 ${on ? 'px-3.5 text-primary-dark' : 'w-11 text-white/80 hover:text-white'}`}>
              {on && <motion.span layoutId="dealer-tab" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-white" />}
              <Icon className={`relative w-5 h-5 ${on ? 'stroke-[2.3]' : ''}`} />
              {on && (
                <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} className="relative ml-2 text-[13px] font-semibold whitespace-nowrap overflow-hidden">
                  {t.label}
                </motion.span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/* ───────── small shared bits ───────── */

export const inr = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;

export const STATE_LOOK: Record<string, { label: string; cls: string }> = {
  trial: { label: 'On trial', cls: 'bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  active: { label: 'Paying', cls: 'bg-[#2fae68]/12 text-[#1f8954] dark:text-[#4ade80]' },
  due: { label: 'Payment due', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' },
  expired: { label: 'Stopped', cls: 'bg-gyment-text/[0.07] text-gyment-muted' },
  suspended: { label: 'Paused', cls: 'bg-red-500/10 text-red-600' },
};

export const COMMISSION_LOOK: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Waiting', cls: 'text-gyment-muted' },
  READY: { label: 'Ready to pay', cls: 'text-[#1f8954] dark:text-[#4ade80]' },
  PAID: { label: 'Paid', cls: 'text-[#1f8954] dark:text-[#4ade80]' },
  REVERSED: { label: 'Cancelled', cls: 'text-red-600 line-through' },
};

/** Mint banner used at the top of each partner page (same look as the member app). */
export function MintBanner({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#e6f7ee] via-[#d9f2e4] to-[#c9ecd8] dark:from-[#16241c] dark:via-[#121c17] dark:to-[#0f1512] dark:ring-1 dark:ring-[#2fae68]/20 p-4 ${className}`}>
      <span aria-hidden className="absolute -right-12 -top-16 w-48 h-48 rounded-full bg-white/40 dark:bg-white/[0.04]" />
      <div className="relative">{children}</div>
    </div>
  );
}
