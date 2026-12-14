'use client';

import { DemoSwitchPill } from '@/components/demo/DemoSwitchPill';
import { demoPass } from '@/lib/demo/client';
import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { App } from 'antd';
import { BarChart3, Dumbbell, Home, Moon, WifiOff, ReceiptText, Sun, Trophy, UserRound, type LucideIcon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { MemberAppProvider, useMemberApp } from '@/context/MemberAppContext';
import { memberSession, offlineStore } from '@/lib/api/member/memberApp.api';
import { PullToRefresh } from './PullToRefresh';
import { InstallAppButton } from './InstallAppButton';
import { AppBackdrop } from '@/components/layout/AppBackdrop';

const noop = () => () => {};

/** Member app frame: top bar, page, floating bottom tabs (only the plan's features). */
export function MemberShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const signedIn = useSyncExternalStore(noop, () => Boolean(memberSession.token()), () => true);
  useEffect(() => {
    if (!signedIn) router.replace('/member/login');
  }, [signedIn, router]);
  if (!signedIn) return <div className="min-h-dvh bg-gyment-bg" />;
  return (
    <MemberAppProvider>
      <Frame>{children}</Frame>
      <DemoSwitchPill app="member" />
    </MemberAppProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname() || '/member';
  const { home, error, reload } = useMemberApp();
  const { message } = App.useApp();
  // a page whose feature the gym's plan turned off → back to Home (also catches an old saved screen)
  const router = useRouter();
  useEffect(() => {
    const f = home?.features;
    if (!f) return;
    const off = (path.startsWith('/member/workout') && !f.workouts) || (path.startsWith('/member/ranks') && !f.leaderboard);
    if (off) router.replace('/member');
  }, [home, path, router]);
  // pull to refresh / back online: reload the app data and remount the page so it fetches again
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(async () => {
    await reload();
    setRefreshKey((k) => k + 1);
  }, [reload]);
  useEffect(() => {
    const on = () => void refresh();
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [refresh]);

  // "Switched to Power Gym" after changing gym (the app reloads)
  useEffect(() => {
    let name: string | null = null;
    try {
      name = sessionStorage.getItem('gyment_member_switched');
      sessionStorage.removeItem('gyment_member_switched');
    } catch {
      /* ignore */
    }
    if (name) setTimeout(() => message.success(`Switched to ${name}`), 400);
  }, [message]);

  return (
    <div className="relative min-h-dvh bg-gyment-bg text-gyment-text">
      <AppBackdrop />
      <TopBar />
      <PullToRefresh onRefresh={refresh} />
      <main className="relative mx-auto w-full max-w-xl px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] pt-1">
        {error && !home ? <LoadError text={error} /> : (
          <AnimatePresence mode="wait">
            <motion.div key={`${path}:${refreshKey}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
              {children}
            </motion.div>
          </AnimatePresence>
        )}
      </main>
      <BottomTabs />
    </div>
  );
}

function LoadError({ text }: { text: string }) {
  const { reload } = useMemberApp();
  return (
    <div className="mt-16 text-center">
      <p className="m-0 text-[15px] font-semibold text-gyment-text">Couldn’t load your gym</p>
      <p className="m-0 mt-1 text-[13.5px] text-gyment-muted">{text}</p>
      <button type="button" onClick={() => reload()} className="mt-5 h-11 px-5 rounded-full bg-primary text-white text-[14px] font-semibold cursor-pointer">Try again</button>
    </div>
  );
}

function TopBar() {
  const { home } = useMemberApp();
  const { isDark, toggleTheme } = useTheme();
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
  // saved gym name is read on the client only (server renders blank) — avoids a hydration mismatch
  const savedGym = useSyncExternalStore(noop, () => memberSession.user()?.gymName ?? '', () => '');
  const gymName = home?.gym.name ?? savedGym;
  const offline = useSyncExternalStore(offlineStore.subscribe, offlineStore.get, () => false);
  return (
    <header className={`sticky top-0 z-30 transition-[background-color,box-shadow,backdrop-filter] duration-300 ${scrolled ? 'bg-gyment-bg/75 backdrop-blur-xl shadow-[0_6px_20px_-14px_rgba(0,0,0,0.35)]' : 'bg-transparent'}`}>
      <div className="mx-auto max-w-xl px-4 pt-[calc(0.6rem+env(safe-area-inset-top,0px))] pb-2.5 flex items-center gap-3">
        <span className="w-9 h-9 shrink-0 rounded-xl app-sidebar-surface text-white font-bold flex items-center justify-center text-[15px]">{gymName.charAt(0).toUpperCase() || 'G'}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14.5px] font-semibold text-gyment-text">{gymName || ' '}</div>
          <AnimatePresence initial={false} mode="wait">
            {offline ? (
              <motion.div key="off" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="inline-flex items-center gap-1 h-5 px-2 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[11px] font-semibold">
                <WifiOff className="w-3 h-3" /> Offline · showing saved data
              </motion.div>
            ) : (
              <motion.div key="on" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[11.5px] text-gyment-muted">Member</motion.div>
            )}
          </AnimatePresence>
        </div>
        <InstallAppButton />
        <motion.button type="button" onClick={toggleTheme} whileTap={{ scale: 0.9, rotate: -20 }} aria-label={isDark ? 'Light mode' : 'Dark mode'} className="w-10 h-10 rounded-full flex items-center justify-center text-gyment-text bg-gyment-text/[0.05] hover:bg-gyment-text/[0.09] cursor-pointer">
          {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </motion.button>
      </div>
    </header>
  );
}

type Tab = { href: string; label: string; icon: LucideIcon };

function useTabs(): Tab[] {
  const { home } = useMemberApp();
  const f = home?.features;
  return [
    { href: '/member', label: 'Home', icon: Home },
    ...(f?.workouts ? [{ href: '/member/workout', label: 'Workout', icon: Dumbbell }] : []),
    { href: '/member/progress', label: 'Progress', icon: BarChart3 },
    { href: '/member/plans', label: 'Plans', icon: ReceiptText },
    ...(f?.leaderboard ? [{ href: '/member/ranks', label: 'Ranks', icon: Trophy }] : []),
    { href: '/member/me', label: 'Me', icon: UserRound },
  ];
}

const isActive = (path: string, href: string) => (href === '/member' ? path === '/member' : path === href || path.startsWith(href + '/'));

/** Floating pill — the active tab opens up to show its name (same as the trainer app). */
function BottomTabs() {
  const path = usePathname() || '/member';
  const tabs = useTabs();
  const { home } = useMemberApp();
  // which tabs show depends on the gym's plan: until that's known, show a placeholder bar (no jump from 4 to 5)
  if (!home) {
    return (
      <nav aria-hidden className="fixed inset-x-0 z-40 bottom-[calc(0.9rem+env(safe-area-inset-bottom,0px))] flex justify-center px-4 pointer-events-none">
        <div className="flex items-center gap-1.5 rounded-full p-1.5 app-sidebar-surface shadow-[0_16px_36px_-14px_rgba(31,137,84,0.7)]">
          <span className="h-12 w-[6.5rem] rounded-full bg-white/90 animate-pulse" />
          {Array.from({ length: 4 }, (_, i) => <span key={i} className="h-12 w-11 flex items-center justify-center"><span className="w-5 h-5 rounded-md bg-white/25 animate-pulse" /></span>)}
        </div>
      </nav>
    );
  }
  return (
    <nav aria-label="Member" className="fixed inset-x-0 z-40 bottom-[calc(0.9rem+env(safe-area-inset-bottom,0px))] flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-full p-1.5 app-sidebar-surface shadow-[0_16px_36px_-14px_rgba(31,137,84,0.7)]">
        {tabs.map((t) => {
          const Icon = t.icon;
          const on = isActive(path, t.href);
          return (
            <Link key={t.href} href={t.href} aria-label={t.label} aria-current={on ? 'page' : undefined} className={`relative flex items-center justify-center h-12 rounded-full transition-colors active:scale-95 ${on ? 'px-3.5 text-primary-dark' : 'w-11 text-white/80 hover:text-white'}`}>
              {on && <motion.span layoutId="member-tab" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-white" />}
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

/** Sign out of the member app (keeps any staff login on the same phone untouched). */
export function memberSignOut() {
  // demo: back to the demo logins (the demo member has no PIN)
  if (demoPass.gymId() && demoPass.gymId() === memberSession.user()?.gymId) {
    window.location.assign('/demo/roles');
    return;
  }
  memberSession.clear();
  window.location.assign('/member/login');
}
