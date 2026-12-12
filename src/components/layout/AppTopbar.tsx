'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimate, useReducedMotion, type Variants } from 'framer-motion';
import { Bell, Menu, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

import type { FabItem } from './MobileFab';
import { MobileFab } from './MobileFab';

interface AppTopbarProps {
  /** Phone/tablet floating button(s). When set, the inline actions are hidden below lg. */
  fab?: FabItem[];
  /** small status chip next to the icons (e.g. "Trial · 9 days left") */
  badge?: React.ReactNode;
  /** Shared-layout id so a welcome screen can fly its greeting into this title. */
  titleLayoutId?: string;
  title: React.ReactNode;
  subtitle?: string;
  actions?: React.ReactNode;
  onOpenMobileNav: () => void;
  userInitials: string;
  unreadCount?: number;
  /** Notification dropdown (positioned by the caller or default absolute) */
  renderNotifications: (open: boolean, close: () => void) => React.ReactNode;
  renderProfileMenu: (open: boolean, close: () => void) => React.ReactNode;
}

const headStagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
const headItem: Variants = {
  hidden: { opacity: 0, y: 8, filter: 'blur(4px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
};

const iconBtn =
  'g-glass relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer border text-gyment-text dark:text-white transition-all duration-200 hover:!border-primary/50 active:scale-95';

export function AppTopbar({
  title,
  subtitle,
  actions,
  onOpenMobileNav,
  userInitials,
  unreadCount = 0,
  renderNotifications,
  renderProfileMenu,
  titleLayoutId,
  fab,
  badge,
}: AppTopbarProps) {
  const { isDark, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // bell swings when the unread count goes up
  const [bellScope, animateBell] = useAnimate();
  const reduceMotion = useReducedMotion();
  const lastCount = useRef(0);
  useEffect(() => {
    const prev = lastCount.current;
    lastCount.current = unreadCount;
    if (reduceMotion || unreadCount <= prev || !bellScope.current) return;
    animateBell(bellScope.current, { rotate: [0, -18, 15, -11, 7, -3, 0] }, { duration: 0.9, ease: 'easeInOut' });
  }, [unreadCount, reduceMotion, animateBell, bellScope]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 transition-[background-color,box-shadow,backdrop-filter] duration-300 ${
        scrolled
          ? 'bg-gyment-bg/80 dark:bg-[#0A0A0A]/80 backdrop-blur-xl shadow-[0_1px_0_rgba(22,33,27,0.06)] dark:shadow-[0_1px_0_rgba(255,255,255,0.06)]'
          : 'bg-transparent'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4">
        {/* Mobile menu */}
        <button type="button" onClick={onOpenMobileNav} className={`${iconBtn} md:hidden rounded-xl`} aria-label="Open navigation menu">
          <Menu className="w-[18px] h-[18px]" />
        </button>

        {/* Title — title, then subtitle, then actions glide in */}
        <motion.div key={typeof title === 'string' ? title : 'node'} initial="hidden" animate="show" variants={headStagger} className="flex-1 min-w-0">
          <motion.h1
            variants={headItem}
            layoutId={titleLayoutId}
            data-page-title
            className="m-0 truncate text-[19px] sm:text-[24px] lg:text-[26px] font-semibold tracking-tight leading-tight text-gyment-text dark:text-white"
            suppressHydrationWarning
          >
            {title}
          </motion.h1>
          {subtitle && (
            <motion.p variants={headItem} className="m-0 mt-0.5 truncate text-[13px] text-gyment-muted dark:text-stone-400 hidden sm:block" suppressHydrationWarning>
              {subtitle}
            </motion.p>
          )}
        </motion.div>

        {/* Actions — inline on desktop, own row on phones */}
        {actions && (
          <motion.div
            key={`a-${title}`}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.12, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className={`${fab?.length ? 'hidden md:flex' : 'flex'} order-last w-full lg:order-none lg:w-auto items-center gap-2 [&>*]:flex-1 lg:[&>*]:flex-none`}
          >
            {actions}
          </motion.div>
        )}

        {fab?.length ? <MobileFab items={fab} /> : null}

        {/* Utilities */}
        <div className="flex items-center gap-2">
          {badge}
          <button
            type="button"
            onClick={toggleTheme}
            className={`${iconBtn} hidden sm:flex`}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-[17px] h-[17px] text-amber-400" /> : <Moon className="w-[17px] h-[17px]" />}
          </button>

          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setNotifOpen((v) => !v);
              }}
              className={iconBtn}
              aria-label="View notifications"
            >
              <span ref={bellScope} className="inline-flex origin-top"><Bell className="w-4.25 h-4.25" /></span>
              {unreadCount > 0 && (
                <span aria-hidden className="absolute -top-1 -right-1 w-4.5 h-4.5 rounded-full bg-danger/50 animate-[badge-ping_2.4s_cubic-bezier(0,0,0.2,1)_infinite] motion-reduce:hidden" />
              )}
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4.5 h-4.5 px-1 rounded-full bg-danger text-white text-[10px] font-bold leading-4.5 text-center tabular-nums ring-2 ring-white dark:ring-[#141414]">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            {renderNotifications(notifOpen, () => setNotifOpen(false))}
          </div>

          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setProfileOpen((v) => !v);
              }}
              className="w-10 h-10 rounded-full shrink-0 cursor-pointer bg-[#1f6644] text-white text-[12.5px] font-semibold tracking-wide flex items-center justify-center transition-opacity duration-200 hover:opacity-90 active:scale-95"
              aria-label="Open profile menu"
              suppressHydrationWarning
            >
              {userInitials || <span className="w-3.5 h-3.5 rounded-full bg-white/30 animate-pulse" />}
            </button>
            {renderProfileMenu(profileOpen, () => setProfileOpen(false))}
          </div>
        </div>
      </div>
    </header>
  );
}
