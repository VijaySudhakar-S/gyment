'use client';

import React from 'react';
import Image from 'next/image';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from 'framer-motion';
import { Moon, Sun, type LucideIcon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

/* ------------------------------------------------------------------ */
/* Shared motion variants for content inside the form column           */
/* ------------------------------------------------------------------ */

const EASE = [0.22, 1, 0.36, 1] as const;

export const authStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.12 } },
  exit: { transition: { staggerChildren: 0.03, staggerDirection: -1 } },
};

export const authItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.2, ease: 'easeIn' } },
};

/* ------------------------------------------------------------------ */
/* Brand mark                                                          */
/* ------------------------------------------------------------------ */

/**
 * GYMENT logo. `onDark` puts the green mark on a white tile so it stays
 * visible on the green illustration panel.
 */
export function GymentLogo({ onDark = false, size = 'md' }: { onDark?: boolean; size?: 'sm' | 'md' }) {
  const tile = size === 'sm' ? 'w-9 h-9 rounded-[11px]' : 'w-11 h-11 rounded-[13px]';
  const mark = size === 'sm' ? 'w-[22px]' : 'w-[30px]';
  const text = size === 'sm' ? 'text-[18px]' : 'text-[21px]';
  return (
    <div className="flex items-center gap-2.5 select-none">
      <span
        className={`${tile} shrink-0 flex items-center justify-center bg-[#ffffff] ${
          onDark
            ? 'shadow-[0_8px_24px_-8px_rgba(0,0,0,0.35)]'
            : 'border border-[#2fae68]/20 dark:border-white/10 shadow-[0_8px_22px_-10px_rgba(47,174,104,0.55)]'
        }`}
      >
        <Image
          src="/gymentLogo-mark.avif"
          alt=""
          width={312}
          height={220}
          unoptimized
          priority
          draggable={false}
          className={`${mark} h-auto`}
        />
      </span>
      <span
        className={`font-extrabold ${text} tracking-[-0.02em] ${
          onDark ? 'text-white' : 'text-gyment-text dark:text-white'
        }`}
      >
        GYMENT
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

export interface AuthPanelContent {
  title: React.ReactNode;
  subtitle: string;
  chips: { icon: LucideIcon; label: string }[];
}

interface AuthShellProps {
  panel: AuthPanelContent;
  children: React.ReactNode;
  /** wider, tighter form column (sign up has more fields) */
  wide?: boolean;
  /** hide the logo above the form (e.g. a success screen) */
  hideLogo?: boolean;
}

/**
 * Layout
 *  - lg+  : two columns filling exactly one viewport (no page scroll). The
 *           illustration shrinks to whatever height is left under the copy.
 *  - <lg  : app-style stack — green hero on top, form "sheet" overlapping it.
 *           The page scrolls normally if the screen is short.
 */
export function AuthShell({ panel, children, wide = false, hideLogo = false }: AuthShellProps) {
  const { isDark, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();

  // Pointer parallax on the illustration panel (mouse only)
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 90, damping: 18, mass: 0.6 });
  const sy = useSpring(my, { stiffness: 90, damping: 18, mass: 0.6 });
  const artX = useTransform(sx, (v) => v * 18);
  const artY = useTransform(sy, (v) => v * 12);
  const chipX = useTransform(sx, (v) => v * -10);
  const chipY = useTransform(sy, (v) => v * -8);
  const glowX = useTransform(sx, (v) => v * 40);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reduceMotion || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };
  // Form side: light-green glow follows the cursor, the ambient blobs lean the other way
  const px = useMotionValue(-9999);
  const py = useMotionValue(-9999);
  const fx = useSpring(px, { stiffness: 60, damping: 20, mass: 0.8 });
  const fy = useSpring(py, { stiffness: 60, damping: 20, mass: 0.8 });
  const nx = useMotionValue(0);
  const ny = useMotionValue(0);
  const ambX = useSpring(useTransform(nx, (v) => v * -70), { stiffness: 40, damping: 18 });
  const ambY = useSpring(useTransform(ny, (v) => v * -50), { stiffness: 40, damping: 18 });
  const handlePagePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set(e.clientX - r.left);
    py.set(e.clientY - r.top);
    nx.set((e.clientX - r.left) / r.width - 0.5);
    ny.set((e.clientY - r.top) / r.height - 0.5);
  };

  const resetPointer = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <div onPointerMove={handlePagePointer} className="relative w-full min-h-dvh lg:h-dvh overflow-x-hidden lg:overflow-hidden bg-gyment-bg dark:bg-[#0A0A0A] flex flex-col lg:grid lg:grid-cols-[1.05fr_1fr] lg:p-3 xl:p-4">
      {/* Ambient page glows (desktop form side) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden hidden lg:block">
        <motion.div
          style={{ x: fx, y: fy }}
          className="absolute left-0 top-0 -ml-[260px] -mt-[260px] w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(110,231,160,0.38),rgba(167,243,197,0.18)_45%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(47,174,104,0.18),transparent_70%)] blur-2xl"
        />
        <motion.div style={{ x: ambX, y: ambY }} className="absolute inset-0">
        <div className="sb-blob sb-blob-1 w-130 h-130 -top-40 right-[10%] bg-[#2fae68]/22 dark:bg-[#2fae68]/12" />
        <div className="sb-blob sb-blob-2 w-115 h-115 top-[35%] -right-40 bg-[#a7f3c5]/45 dark:bg-emerald-500/10" />
        <div className="sb-blob sb-blob-3 w-105 h-105 -bottom-48 right-[25%] bg-[#bef264]/20 dark:bg-emerald-500/10" />
        <div className="sb-blob sb-blob-4 w-80 h-80 top-[15%] right-[30%] bg-[#6ee7a0]/25 dark:bg-[#2fae68]/8" />
        </motion.div>
      </div>

      {/* Theme toggle */}
      <motion.button
        type="button"
        initial={{ opacity: 0, scale: 0.6, rotate: -90 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.7 }}
        onClick={toggleTheme}
        className="absolute lg:fixed top-4 right-4 sm:top-5 sm:right-5 z-50 w-10 h-10 rounded-xl border border-white/30 lg:border-gyment-border bg-white/20 lg:bg-white/80 dark:bg-white/5 backdrop-blur-md flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 hover:border-primary/40 active:scale-95"
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-white lg:text-gyment-text" />
        )}
      </motion.button>

      {/* ---------------- Illustration panel / mobile hero ---------------- */}
      <motion.section
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetPointer}
        className="auth-panel-gradient relative isolate overflow-hidden text-white flex flex-col shrink-0
          rounded-b-[28px] sm:rounded-b-[36px] lg:rounded-[26px] lg:h-full lg:min-h-0
          px-5 pt-5 pb-12 sm:px-9 sm:pt-8 sm:pb-14 lg:p-10 xl:p-12 lg:[@media(max-height:760px)]:p-8"
      >
        {/* Moving light blobs */}
        <div aria-hidden className="absolute inset-0 -z-10">
          <div className="sb-blob sb-slow sb-blob-1 w-[60%] aspect-square top-[-15%] left-[-15%] bg-[#6ee7a0]/45" />
          <div className="sb-blob sb-slow sb-blob-2 w-[55%] aspect-square top-[30%] right-[-20%] bg-[#bef264]/30" />
          <div className="sb-blob sb-slow sb-blob-3 w-[70%] aspect-square bottom-[-30%] left-[5%] bg-[#04391f]/70" />
          <div className="sb-blob sb-slow sb-blob-4 w-[40%] aspect-square top-[45%] left-[25%] bg-[#34d399]/35" />
          <div className="auth-dots absolute inset-0" />
        </div>

        <motion.div initial="hidden" animate="show" variants={authStagger} className="shrink-0 lg:max-w-120">
          <motion.div variants={authItem} className="mb-5 sm:mb-7 lg:mb-9 lg:[@media(max-height:760px)]:mb-5">
            <GymentLogo onDark size="sm" />
          </motion.div>
          <div className="overflow-hidden pb-1">
            <motion.h2
              initial={{ y: '105%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
              className="auth-title max-w-[17ch] sm:max-w-none text-[25px] sm:text-[33px] lg:text-[40px] xl:text-[48px] lg:[@media(max-height:760px)]:text-[35px] font-extrabold leading-[1.08] tracking-[-0.025em]"
            >
              {panel.title}
            </motion.h2>
          </div>
          <motion.p
            initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, delay: 0.55, ease: EASE }}
            className="hidden sm:block mt-3 lg:mt-4 text-[15px] lg:text-[16.5px] leading-relaxed text-white/80 max-w-110"
          >
            {panel.subtitle}
          </motion.p>
        </motion.div>

        {/* Illustration — fills the remaining height on desktop, fixed height on smaller screens */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.25, ease: EASE }}
          className="relative mt-3 sm:mt-5 lg:mt-4 h-47.5 sm:h-70 md:h-80 lg:h-auto lg:flex-1 lg:min-h-0 @container-size flex items-end justify-center"
        >
          {/* A 3:2 box that is as large as possible while fitting the container */}
          <div className="relative w-[min(86cqw,129cqh)] aspect-3/2">
            <motion.div
              aria-hidden
              style={{ x: glowX }}
              className="absolute left-[12%] right-[12%] top-[8%] bottom-[18%] rounded-full bg-white/25 blur-3xl"
            />
            <div
              aria-hidden
              className="auth-shadow-pulse absolute bottom-[3%] left-1/2 -translate-x-1/2 w-[62%] h-[7%] rounded-[50%] bg-black/40 blur-xl"
            />

            <motion.div style={{ x: artX, y: artY }} className="absolute inset-0">
              <div className="auth-float w-full h-full">
                <Image
                  src="/loginLeft3d.avif"
                  alt="Gym owner tracking members on the GYMENT app"
                  width={1536}
                  height={1024}
                  priority
                  unoptimized
                  draggable={false}
                  className="w-full h-full object-contain select-none drop-shadow-[0_24px_40px_rgba(0,0,0,0.25)]"
                />
              </div>
            </motion.div>

            {/* Floating feature chips (desktop) */}
            {panel.chips.slice(0, 2).map((chip, i) => {
              const Icon = chip.icon;
              return (
                <motion.div
                  key={chip.label}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.7 + i * 0.15, duration: 0.5, ease: EASE }}
                  style={{ x: chipX, y: chipY }}
                  className={`hidden lg:block absolute ${i === 0 ? 'left-[0%] top-[16%]' : 'right-[0%] top-[48%]'}`}
                >
                  <div className={i === 0 ? 'auth-float-slow' : 'auth-float'}>
                    <div className="flex items-center gap-2 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md px-3 py-2 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.35)] transition-transform duration-300 hover:scale-[1.06] hover:bg-white/20">
                      <span className="w-7 h-7 rounded-lg bg-[#ffffff] flex items-center justify-center">
                        <Icon className="w-4 h-4 text-primary" strokeWidth={2.4} />
                      </span>
                      <span className="text-[12.5px] font-semibold text-white pr-1">{chip.label}</span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </motion.section>

      {/* ---------------- Form column / mobile sheet ---------------- */}
      <section
        className="relative z-10 flex-1 -mt-7 sm:-mt-9 lg:mt-0 rounded-t-[28px] sm:rounded-t-[36px] lg:rounded-none
          bg-gyment-bg dark:bg-[#0A0A0A] lg:bg-transparent lg:dark:bg-transparent!
          flex flex-col lg:min-h-0 lg:overflow-y-auto
          px-5 pt-8 pb-10 sm:px-10 sm:pt-11 sm:pb-14 lg:px-10 lg:py-8 xl:px-14"
      >
        <div className={`w-full mx-auto lg:my-auto ${wide ? 'max-w-[480px]' : 'max-w-105'}`}>
          {!hideLogo && (
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.92, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
            className={`hidden lg:flex justify-center ${wide ? 'mb-5' : 'mb-9 lg:[@media(max-height:760px)]:mb-6'}`}
          >
            <GymentLogo />
          </motion.div>
          )}
          {children}
        </div>
      </section>
    </div>
  );
}
