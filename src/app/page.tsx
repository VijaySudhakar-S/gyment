'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarCheck, Check, Wallet } from 'lucide-react';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { GymentLogo } from '@/components/auth/AuthShell';
import HeroBackdrop from '@/components/gym-admin/dashboard/HeroBackdrop';
import { signupApi } from '@/lib/api/gymadmin/signup.api';

const noop = () => () => {};
const homeFor = (role?: string) =>
  role === 'SUPER_ADMIN' ? '/super-admin' : role === 'TRAINER' ? '/trainer' : role === 'RECEPTIONIST' ? '/attendance' : '/dashboard';
const APP_LABEL = (role?: string) => (role === 'SUPER_ADMIN' ? 'admin panel' : role === 'TRAINER' ? 'trainer app' : role === 'RECEPTIONIST' ? 'check-in' : 'dashboard');
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Landing page for visitors. Logged-in users (and the installed app) go straight to their own home.
 */
export default function HomePage() {
  const router = useRouter();
  // who is here (read on the client only; the server renders the logged-out view)
  // a JSON string so the snapshot is stable between reads
  const who = useSyncExternalStore(
    noop,
    () => {
      if (!tokenStorage.getToken()) return '';
      const u = tokenStorage.getUser<{ role?: string; name?: string }>();
      return JSON.stringify({ role: u?.role ?? '', name: u?.name ?? '' });
    },
    () => '',
  );
  const user = useMemo(() => (who ? (JSON.parse(who) as { role: string; name: string }) : null), [who]);
  const standalone = useSyncExternalStore(noop, () => window.matchMedia('(display-mode: standalone)').matches, () => false);
  const [signup, setSignup] = useState<{ enabled: boolean; trialDays: number }>({ enabled: true, trialDays: 14 });
  const home = homeFor(user?.role);

  useEffect(() => {
    // the installed app opens straight into the app, not the website
    if (standalone) { router.replace(user ? home : '/login'); return; }
    document.title = 'GYMENT — Gym management app';
    signupApi.info().then((r) => r.data && setSignup(r.data)).catch(() => undefined);
  }, [standalone, user, home, router]);

  if (standalone) return <div className="min-h-dvh bg-gyment-bg" />;
  const loggedIn = Boolean(user);
  const first = (user?.name ?? '').split(' ')[0];

  return (
    <div className="relative min-h-dvh overflow-hidden bg-gyment-bg dark:bg-[#0A0A0A] text-gyment-text flex flex-col">
      {/* moving blurred greens */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="sb-blob sb-slow sb-blob-1 w-[560px] h-[560px] -top-48 -left-40 bg-[#2fae68]/18" />
        <div className="sb-blob sb-slow sb-blob-2 w-[520px] h-[520px] top-[20%] -right-40 bg-[#a7f3c5]/45 dark:bg-emerald-500/10" />
        <div className="sb-blob sb-slow sb-blob-3 w-[480px] h-[480px] -bottom-56 left-[30%] bg-[#bef264]/20 dark:bg-emerald-500/10" />
      </div>

      {/* top bar */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between"
      >
        <GymentLogo size="sm" />
        <nav className="flex items-center gap-2">
          {loggedIn ? (
            <Link href={home} className="h-10 px-4 rounded-full inline-flex items-center gap-1.5 text-[14px] font-semibold bg-primary hover:bg-primary-dark !text-white shadow-[0_6px_16px_rgba(47,174,104,0.3)] transition-colors">
              Open {APP_LABEL(user?.role)} <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link href="/login" className="h-10 px-4 rounded-full inline-flex items-center text-[14px] font-semibold !text-gyment-text hover:bg-primary/10 transition-colors">Log in</Link>
              {signup.enabled && (
                <Link href="/signup" className="h-10 px-4 rounded-full inline-flex items-center text-[14px] font-semibold bg-primary hover:bg-primary-dark !text-white shadow-[0_6px_16px_rgba(47,174,104,0.3)] transition-colors">Sign up</Link>
              )}
            </>
          )}
        </nav>
      </motion.header>

      {/* hero */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-14 lg:pt-10 grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-10 lg:gap-14 items-center">
        <div className="text-center lg:text-left">
          <div className="overflow-hidden pb-1">
            <motion.h1
              initial={{ y: '105%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
              className="auth-title-dark m-0 text-[36px] sm:text-[48px] xl:text-[60px] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#0b2a1b] dark:text-white"
            >
              Run your gym from <span>one app</span>
            </motion.h1>
          </div>
          <motion.p
            initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, delay: 0.5, ease: EASE }}
            className="mt-4 mx-auto lg:mx-0 max-w-[46ch] text-[16px] sm:text-[18px] leading-relaxed text-gyment-muted"
          >
            Members, check-ins, payments and trainers — on your phone and laptop. Remind members on WhatsApp in one tap.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.75, ease: EASE }}
            className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3"
          >
            {loggedIn ? (
              <Link href={home} className="btn-shine group relative overflow-hidden h-13 px-7 rounded-2xl inline-flex items-center justify-center gap-2 text-[16px] font-bold bg-primary hover:bg-primary-dark !text-white shadow-[0_14px_30px_-12px_rgba(47,174,104,0.8)] transition-colors">
                {first ? `Continue as ${first}` : `Go to ${APP_LABEL(user?.role)}`} <ArrowRight className="w-4.5 h-4.5 transition-transform group-hover:translate-x-1" />
              </Link>
            ) : signup.enabled && (
              <Link href="/signup" className="btn-shine group relative overflow-hidden h-13 px-7 rounded-2xl inline-flex items-center justify-center gap-2 text-[16px] font-bold bg-primary hover:bg-primary-dark !text-white shadow-[0_14px_30px_-12px_rgba(47,174,104,0.8)] transition-colors">
                Start free trial <ArrowRight className="w-4.5 h-4.5 transition-transform group-hover:translate-x-1" />
              </Link>
            )}
            {!loggedIn && (
              <Link href="/login" className="h-13 px-7 rounded-2xl inline-flex items-center justify-center text-[16px] font-semibold g-glass border !text-gyment-text hover:border-primary/40 transition-colors">
                Log in
              </Link>
            )}
          </motion.div>
          {signup.enabled && !loggedIn && (
            <motion.ul
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              className="m-0 mt-5 p-0 list-none flex flex-wrap justify-center lg:justify-start gap-x-5 gap-y-1.5 text-[13.5px] text-gyment-muted"
            >
              {[`${signup.trialDays}-day free trial`, 'Ready in a minute'].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-primary" />{t}</li>
              ))}
            </motion.ul>
          )}
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="m-0 mt-4 text-[13.5px] text-gyment-muted text-center lg:text-left">
            Know gym owners? <Link href="/partner" className="font-semibold !text-primary-dark dark:!text-primary hover:underline">Become a partner and earn every month →</Link>
          </motion.p>
        </div>

        {/* picture */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.3, ease: EASE }}
          className="relative"
        >
          <div className="relative aspect-[4/3] sm:aspect-[16/11] rounded-[28px] overflow-hidden border border-[#2fae68]/15 shadow-[0_30px_60px_-30px_rgba(31,137,84,0.6)] bg-[#dff3e7]">
            <HeroBackdrop fadeOnPhone={false} />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0b2a1b]/25 to-transparent" />
          </div>
          <motion.div
            aria-hidden
            className="absolute -left-4 sm:-left-8 -bottom-6 w-[38%] max-w-[230px]"
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Image src="/loginLeft3d.avif" alt="" width={460} height={460} priority className="w-full h-auto drop-shadow-[0_20px_30px_rgba(0,0,0,0.25)]" />
          </motion.div>
          {[
            { icon: CalendarCheck, label: 'Checked in', cls: 'top-5 left-5', d: 0 },
            { icon: Wallet, label: '₹1,500 received', cls: 'top-16 right-4 sm:right-6', d: 1.2 },
          ].map(({ icon: Icon, label, cls, d }) => (
            <motion.div
              key={label}
              className={`absolute ${cls} hidden sm:flex items-center gap-2 rounded-2xl bg-white/85 dark:bg-[#0d2419]/85 backdrop-blur-md border border-white/60 px-3 py-2 text-[13px] font-semibold text-[#0b2a1b] dark:text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)]`}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1, y: [0, -6, 0] }}
              transition={{ opacity: { delay: 1 + d * 0.3 }, scale: { delay: 1 + d * 0.3, type: 'spring' }, y: { duration: 4, delay: d, repeat: Infinity, ease: 'easeInOut' } }}
            >
              <span className="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center"><Icon className="w-4 h-4" /></span>
              {label}
            </motion.div>
          ))}
        </motion.div>
      </main>
    </div>
  );
}
