'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useAnimate } from 'framer-motion';
import { greetingFor } from '@/components/shared/DashboardKit';
import { cachedLogo, loadLogo } from '@/lib/gymadmin/logoCache';
import { tokenStorage } from '@/lib/auth/tokenStorage';

const ROLE: Record<string, string> = { GYM_ADMIN: 'Owner', RECEPTIONIST: 'Front desk', TRAINER: 'Trainer' };
const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Welcome screen right after login. Logo, gym name and greeting appear, then the greeting
 * glides into the page title's exact spot and the screen fades away.
 */
export function WelcomeIntro({ gymName, onDone }: { gymName: string; onDone: () => void }) {
  const user = tokenStorage.getUser<{ name?: string; gymName?: string; role?: string }>();
  const first = (user?.name ?? '').split(' ')[0];
  const gym = gymName || user?.gymName || 'Your gym';
  const letter = (gym.trim()[0] ?? 'G').toUpperCase();
  const greeting = `${greetingFor()}${first ? `, ${first}` : ''}`;

  const [logo, setLogo] = useState<string | null>(() => cachedLogo());
  const [leaving, setLeaving] = useState(false);
  const [scope, animate] = useAnimate();
  const titleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    loadLogo().then((l) => alive && setLogo(l));
    let t2: ReturnType<typeof setTimeout> | undefined;
    const t1 = setTimeout(() => {
      setLeaving(true);
      const el = titleRef.current;
      const from = el?.getBoundingClientRect();
      const to = document.querySelector('[data-page-title]')?.getBoundingClientRect();
      if (el && from && to && to.width > 0) {
        // match the visible text height (title line-height differs a little)
        animate(el, { x: to.left - from.left, y: to.top - from.top, scale: to.height / from.height }, { duration: 0.65, ease });
      }
      t2 = setTimeout(onDone, 700);
    }, 2000);
    return () => {
      alive = false;
      clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
  }, [animate, onDone]);

  const words = greeting.split(' ');

  return createPortal(
    <motion.div
      ref={scope}
      key="welcome"
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      className="fixed inset-0 z-[5000] overflow-hidden"
      role="status"
      aria-label={`${greeting}. Welcome to ${gym}`}
    >
      {/* background: moving soft green, fades out while the title flies */}
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(120deg,#b9ebcc_0%,#e3f8eb_30%,#ffffff_50%,#d6f4e2_70%,#a9e6c1_100%)] dark:bg-[linear-gradient(120deg,#0e3321_0%,#14482f_30%,#0b2518_50%,#16533a_70%,#0d2d1e_100%)]"
        style={{ backgroundSize: '220% 220%' }}
        initial={{ backgroundPosition: '0% 50%' }}
        animate={{ backgroundPosition: '100% 50%', opacity: leaving ? 0 : 1 }}
        transition={{ backgroundPosition: { duration: 4, ease: 'easeInOut' }, opacity: { duration: 0.7, ease } }}
      />
      <motion.span aria-hidden className="absolute -left-32 -top-32 w-[520px] h-[520px] rounded-full bg-[#8fe0b0]/45 dark:bg-[#2fae68]/20 blur-3xl" animate={{ x: [0, 180], y: [0, 90], opacity: leaving ? 0 : 1 }} transition={{ duration: 4, ease: 'easeInOut' }} />
      <motion.span aria-hidden className="absolute -right-32 -bottom-32 w-[460px] h-[460px] rounded-full bg-[#c6f36b]/30 dark:bg-[#1f8954]/25 blur-3xl" animate={{ x: [0, -160], y: [0, -70], opacity: leaving ? 0 : 1 }} transition={{ duration: 4, ease: 'easeInOut' }} />

      <div className="relative h-full flex flex-col items-center justify-center text-center px-6">
        {/* everything except the greeting leaves first */}
        <motion.div animate={leaving ? { opacity: 0, y: -12, scale: 0.96 } : { opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease }} className="flex flex-col items-center">
          <div className="relative w-[112px] h-[112px]">
            <motion.span
              aria-hidden
              className="absolute -inset-[3px] rounded-[34px] bg-[conic-gradient(from_0deg,#2fae68,#c6f36b,#ffffff,#2fae68)] opacity-80"
              initial={{ rotate: 0, opacity: 0 }}
              animate={{ rotate: 360, opacity: 0.85 }}
              transition={{ rotate: { duration: 3, repeat: Infinity, ease: 'linear' }, opacity: { duration: 0.4 } }}
            />
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 18 }}
              className="relative w-full h-full rounded-[32px] bg-white dark:bg-[#0f2a1d] shadow-[0_24px_60px_-24px_rgba(31,137,84,0.7)] flex items-center justify-center overflow-hidden"
            >
              {logo ? (
                <motion.img key="logo" src={logo} alt={`${gym} logo`} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="w-[84%] h-[84%] object-contain" />
              ) : (
                <span className="text-[52px] font-bold leading-none bg-[linear-gradient(135deg,#1f8954,#2fae68)] bg-clip-text text-transparent">{letter}</span>
              )}
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, ease }} className="mt-7 text-[13px] font-medium text-[#3d6b52] dark:text-white/60 inline-flex items-center gap-2">
            <span className="h-px w-6 bg-[#1f8954]/30" /> Welcome to <span className="h-px w-6 bg-[#1f8954]/30" />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 14, letterSpacing: '0.08em', filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, letterSpacing: '-0.01em', filter: 'blur(0px)' }}
            transition={{ delay: 0.35, duration: 0.7, ease }}
            className="mt-1 text-[30px] sm:text-[42px] font-bold leading-tight bg-[linear-gradient(120deg,#1f8954_0%,#2fae68_50%,#17744a_100%)] bg-clip-text text-transparent dark:bg-[linear-gradient(120deg,#9ff0c1,#c6f36b)]"
          >
            {gym}
          </motion.div>
        </motion.div>

        {/* the greeting: words rise one by one, then the whole line flies to the page title */}
        <div ref={titleRef} style={{ transformOrigin: '0 0' }} className="mt-4 text-[26px] sm:text-[38px] font-semibold tracking-tight leading-tight text-gyment-text dark:text-white whitespace-nowrap">
          {words.map((w, i) => (
            <span key={i} className="inline-block overflow-hidden align-bottom">
              <motion.span className="inline-block" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 0.75 + i * 0.1, duration: 0.6, ease }}>
                {w}
                {i < words.length - 1 ? ' ' : ''}
              </motion.span>
            </span>
          ))}
        </div>

        <motion.div animate={leaving ? { opacity: 0 } : { opacity: 1 }} transition={{ duration: 0.25 }} className="mt-4 flex flex-col items-center">
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="m-0 text-[14px] text-[#3d6b52] dark:text-white/60">
            Signed in as {user?.name ?? 'you'}{user?.role && ROLE[user.role] ? ` · ${ROLE[user.role]}` : ''}
          </motion.p>
          <div className="mt-8 w-40 h-[3px] rounded-full bg-[#1f8954]/10 overflow-hidden">
            <motion.span className="block h-full rounded-full bg-[linear-gradient(90deg,#35c477,#1f8954)]" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 1.9, ease: 'easeInOut' }} />
          </div>
        </motion.div>
      </div>
    </motion.div>,
    document.body,
  );
}
