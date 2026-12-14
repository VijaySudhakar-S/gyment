'use client';

import { SwitchedToast } from '@/components/gym-admin/layout/SwitchedToast';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ClipboardList, Download, Home, LayoutDashboard, Lock, LogOut, Moon, Sun, UserRound, Users, type LucideIcon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useInstallApp } from '@/hooks/useInstallApp';
import { AppBackdrop } from '@/components/layout/AppBackdrop';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { DemoSwitchPill } from '@/components/demo/DemoSwitchPill';
import { TrainerProvider, useTrainer } from '@/context/TrainerContext';
import { Avatar } from './TrainerKit';
import { InstallSheet } from '@/components/pwa/InstallSheet';

interface Tab {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Trainer app frame: phone → top bar + floating bottom tabs; laptop → side rail. */
export function TrainerShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    document.title = 'GYMENT — Trainer';
    try { sessionStorage.removeItem('gyment_intro'); } catch {}
    const token = tokenStorage.getToken();
    const role = tokenStorage.getUser<{ role?: string }>()?.role;
    if (!token) router.replace('/login?redirect=/trainer');
    else if (role === 'SUPER_ADMIN') router.replace('/super-admin');
    else if (role && role !== 'TRAINER' && role !== 'GYM_ADMIN') router.replace('/dashboard');
    else {
      const t = setTimeout(() => setAllowed(true), 0);
      return () => clearTimeout(t);
    }
  }, [router]);

  if (!allowed) return <div className="min-h-dvh bg-gyment-bg" />;
  return (
    <TrainerProvider>
      <div className="relative min-h-dvh bg-gyment-bg text-gyment-text">
        <AppBackdrop />
        <Gate>{children}</Gate>
        <DemoSwitchPill app="staff" />
      </div>
    </TrainerProvider>
  );
}

const signOut = (router: ReturnType<typeof useRouter>) => {
  // demo: back to the demo logins (there's no password to sign in again)
  if (tokenStorage.getUser<{ demo?: boolean }>()?.demo) {
    router.push('/demo/roles');
    return;
  }
  tokenStorage.clearSession();
  router.replace('/login');
};

function useTabs(): Tab[] {
  const { me } = useTrainer();
  const w = !!me?.features.workouts;
  return [
    { href: '/trainer', label: 'Today', icon: Home },
    ...(w ? [{ href: '/trainer/members', label: 'Members', icon: Users }, { href: '/trainer/templates', label: 'Templates', icon: ClipboardList }] : []),
    { href: '/trainer/profile', label: 'Profile', icon: UserRound },
  ];
}

const isActive = (path: string, href: string) => (href === '/trainer' ? path === '/trainer' : path === href || path.startsWith(href + '/'));

function Gate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { me, loading, error } = useTrainer();

  useEffect(() => {
    if (error?.code === 'NOT_TRAINER') router.replace('/dashboard');
  }, [error, router]);

  if (loading) {
    return (
      <div className="relative mx-auto max-w-xl px-4 pt-6 space-y-4">
        <span className="g-bone block h-12 !rounded-2xl" />
        <span className="g-bone block h-40 !rounded-[26px]" />
        <span className="g-bone block h-64 !rounded-[22px]" />
      </div>
    );
  }
  if (!me) {
    return (
      <main className="relative min-h-dvh flex items-center justify-center px-6">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="g-card !rounded-[26px] max-w-md w-full p-8 text-center">
          <span className="mx-auto w-14 h-14 rounded-[18px] bg-gyment-text/[0.05] text-gyment-muted flex items-center justify-center"><Lock className="w-6 h-6" /></span>
          <h1 className="m-0 mt-4 text-[19px] font-semibold text-gyment-text">Trainer app unavailable</h1>
          <p className="m-0 mt-1.5 text-[14px] text-gyment-muted">{error?.message || 'Please try again.'}</p>
          <button type="button" onClick={() => signOut(router)} className="mt-5 inline-flex h-11 px-6 rounded-full bg-primary !text-white text-[14px] font-semibold items-center gap-2 cursor-pointer active:scale-[0.97]">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </motion.div>
      </main>
    );
  }
  return (
    <>
      <SideRail />
      <div className="lg:pl-[264px]">
        <TopBar />
        <main className="relative mx-auto w-ful max-w-[2000px] px-4 md:px-6 lg:px-10 pt-2 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] lg:pb-12">{children}</main>
      </div>
      <BottomTabs />
      <SwitchedToast />
      <InstallSheet title="Get the trainer app" body="Open your members and workouts from your home screen, like any app." />
    </>
  );
}

function GymMark({ size = 36 }: { size?: number }) {
  const { me } = useTrainer();
  if (!me) return null;
  return me.features.branding && me.gym.logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={me.gym.logo} alt="" className="rounded-xl object-contain bg-white shrink-0" style={{ width: size, height: size }} />
  ) : (
    <span className="rounded-xl bg-primary text-white font-bold flex items-center justify-center shrink-0" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {me.gym.name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Phones & tablets: see-through bar that gets a soft blurred background once you scroll. */
function TopBar() {
  const { me } = useTrainer();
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
  if (!me) return null;
  return (
    <header className={`sticky top-0 z-30 transition-[background-color,box-shadow,backdrop-filter] duration-300 ${scrolled ? 'bg-gyment-bg/75 backdrop-blur-xl shadow-[0_6px_20px_-14px_rgba(0,0,0,0.35)]' : 'bg-transparent'}`}>
      <div className="mx-auto max-w-xl md:max-w-2xl lg:max-w-6xl xl:max-w-7xl px-4 md:px-6 lg:px-10 pt-[calc(0.6rem+env(safe-area-inset-top,0px))] lg:pt-5 pb-2.5 flex items-center gap-3">
        <span className="lg:hidden"><GymMark /></span>
        <div className="min-w-0 flex-1 lg:hidden">
          <div className="truncate text-[14.5px] font-semibold text-gyment-text">{me.gym.name}</div>
          <div className="text-[11.5px] text-gyment-muted">Trainer{me.trainer.status === 'ON_LEAVE' ? ' · On leave' : ''}</div>
        </div>
        {/* laptops: each page's title is placed here (see TopTitle) */}
        <div id="trainer-top-title" className="hidden lg:block min-w-0 flex-1" />
        <InstallButton />
        {me.asAdmin && (
          <Link href="/dashboard" aria-label="Gym dashboard" className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center text-gyment-text bg-gyment-text/[0.05] hover:bg-gyment-text/[0.09]">
            <LayoutDashboard className="w-[18px] h-[18px]" />
          </Link>
        )}
        <motion.button type="button" onClick={toggleTheme} whileTap={{ scale: 0.9, rotate: -20 }} aria-label={isDark ? 'Light mode' : 'Dark mode'} className="w-10 h-10 rounded-full flex items-center justify-center text-gyment-text bg-gyment-text/[0.05] hover:bg-gyment-text/[0.09] cursor-pointer">
          {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </motion.button>
        <Link href="/trainer/profile" aria-label="Your profile" className="active:scale-95 transition-transform">
          <Avatar name={me.trainer.name} size={38} />
        </Link>
      </div>
    </header>
  );
}

/** Laptops & tablets: "Install app" pill in the top bar (phones get the popup and the Profile row). */
function InstallButton() {
  const app = useInstallApp();
  if (app.installed || !app.canPrompt) return null;
  return (
    <motion.button type="button" onClick={() => void app.install()} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} whileTap={{ scale: 0.95 }} className="hidden md:inline-flex h-10 px-4 rounded-full items-center gap-2 bg-primary/10 text-primary-dark dark:text-primary text-[13.5px] font-semibold hover:bg-primary/15 cursor-pointer">
      <Download className="w-4 h-4" /> Install app
    </motion.button>
  );
}

/** Laptops: fixed side rail in the gym-admin style. */
function SideRail() {
  const path = usePathname() || '/trainer';
  const router = useRouter();
  const { me } = useTrainer();
  const tabs = useTabs();
  if (!me) return null;
  return (
    <aside className="hidden lg:flex fixed inset-y-3 left-3 z-40 w-[240px] flex-col rounded-[26px] app-sidebar-surface isolate text-white p-4">
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[26px] pointer-events-none">
        <div className="sb-blob sb-blob-1 w-[110%] aspect-square -top-[15%] -left-[45%] bg-[#6ee7a0]/45" />
        <div className="sb-blob sb-blob-2 w-[95%] aspect-square top-[30%] -right-[50%] bg-[#bef264]/30" />
        <div className="sb-blob sb-blob-3 w-[120%] aspect-square -bottom-[25%] -left-[30%] bg-[#04391f]/70" />
        <div className="sb-blob sb-blob-4 w-[70%] aspect-square top-[55%] left-[10%] bg-[#34d399]/35" />
      </div>
      <div className="flex items-center gap-3 px-1 pb-4 border-b border-white/12">
        <GymMark size={40} />
        <div className="min-w-0">
          <div className="truncate text-[15px] font-bold">{me.gym.name}</div>
          <div className="text-[12px] text-white/75">Trainer app</div>
        </div>
      </div>
      <nav aria-label="Trainer" className="mt-4 flex-1 space-y-1">
        {tabs.map((t) => {
          const on = isActive(path, t.href);
          const Icon = t.icon;
          return (
            <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined} className={`relative flex items-center gap-3 h-11 px-3 rounded-2xl text-[14px] font-medium ${on ? 'text-white' : 'text-white/80 hover:text-white'}`}>
              {on && <motion.span layoutId="trainer-rail" transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-2xl bg-white/20" />}
              <Icon className="relative w-[18px] h-[18px]" />
              <span className="relative">{t.label}</span>
            </Link>
          );
        })}
      </nav>
      {me.asAdmin && (
        <Link href="/dashboard" className="mb-2 flex items-center gap-3 h-11 px-3 rounded-2xl text-[14px] font-medium text-white/85 hover:text-white hover:bg-white/10">
          <LayoutDashboard className="w-[18px] h-4.5" /> Gym dashboard
        </Link>
      )}
      <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-2.5">
        <Avatar name={me.trainer.name} size={38} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-semibold">{me.trainer.name}</div>
          <div className="truncate text-[11.5px] text-white/70">{me.trainer.specialization || me.gym.name}</div>
        </div>
        <button type="button" aria-label="Sign out" onClick={() => signOut(router)} className="w-8 h-8 rounded-xl flex items-center justify-center text-white/80 hover:bg-white/15 cursor-pointer">
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}

/** Phones & tablets: compact floating pill — the active tab opens up to show its name. */
function BottomTabs() {
  const path = usePathname() || '/trainer';
  const tabs = useTabs();
  return (
    <nav aria-label="Trainer" className="lg:hidden fixed inset-x-0 z-40 bottom-[calc(0.9rem+env(safe-area-inset-bottom,0px))] flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full p-1.5 app-sidebar-surface shadow-[0_16px_36px_-14px_rgba(31,137,84,0.7)]">
        {tabs.map((t) => {
          const Icon = t.icon;
          const on = isActive(path, t.href);
          return (
            <Link key={t.href} href={t.href} aria-label={t.label} aria-current={on ? 'page' : undefined} className={`relative flex items-center justify-center h-12 rounded-full transition-colors active:scale-95 ${on ? 'px-4 text-primary-dark' : 'w-12 text-white/80 hover:text-white'}`}>
              {on && <motion.span layoutId="trainer-tab" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-white" />}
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
