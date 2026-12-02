'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Menu, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

interface AppTopbarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  onOpenMobileNav: () => void;
  userInitials: string;
  unreadCount?: number;
  /** Notification dropdown (positioned by the caller or default absolute) */
  renderNotifications: (open: boolean, close: () => void) => React.ReactNode;
  renderProfileMenu: (open: boolean, close: () => void) => React.ReactNode;
}

const iconBtn =
  'relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer bg-white dark:bg-white/[0.06] border border-gyment-border dark:border-white/10 text-gyment-text dark:text-white transition-all duration-200 hover:border-primary/40 hover:bg-gyment-bg dark:hover:bg-white/10 active:scale-95';

export function AppTopbar({
  title,
  subtitle,
  actions,
  onOpenMobileNav,
  userInitials,
  unreadCount = 0,
  renderNotifications,
  renderProfileMenu,
}: AppTopbarProps) {
  const { isDark, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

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

        {/* Title */}
        <motion.div
          key={title}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1 min-w-0"
        >
          <h1 className="m-0 truncate text-[19px] sm:text-[24px] lg:text-[26px] font-semibold tracking-[-0.025em] leading-tight text-gyment-text dark:text-white" suppressHydrationWarning>
            {title}
          </h1>
          {subtitle && (
            <p className="m-0 mt-0.5 truncate text-[13px] text-gyment-muted dark:text-stone-400 hidden sm:block" suppressHydrationWarning>
              {subtitle}
            </p>
          )}
        </motion.div>

        {/* Actions — inline on desktop, own row on phones */}
        {actions && (
          <div className="order-last w-full sm:order-none sm:w-auto flex items-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
            {actions}
          </div>
        )}

        {/* Utilities */}
        <div className="flex items-center gap-2">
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
              <Bell className="w-[17px] h-[17px]" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-danger ring-2 ring-white dark:ring-[#141414]" />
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
              {userInitials}
            </button>
            {renderProfileMenu(profileOpen, () => setProfileOpen(false))}
          </div>
        </div>
      </div>
    </header>
  );
}
