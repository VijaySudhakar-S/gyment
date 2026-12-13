'use client';

import { flushSync } from 'react-dom';


import React, { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { isLightOnly } from '@/lib/theme/lightOnly';

export type ThemeMode = 'light' | 'dark';

export interface ThemeContextType {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const THEME_STORAGE_KEY = 'gyment_theme_mode';

/** The server reads this cookie to render <html class="dark"> directly — no inline script needed. */
const writeCookie = (mode: ThemeMode) => {
  document.cookie = `${THEME_STORAGE_KEY}=${mode}; path=/; max-age=31536000; SameSite=Lax`;
};

export const ThemeProvider: React.FC<{ children: React.ReactNode; initialTheme?: ThemeMode }> = ({ children, initialTheme = 'light' }) => {
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme);
  const [mounted, setMounted] = useState<boolean>(false);
  const pathname = usePathname();
  const lightOnly = isLightOnly(pathname);


  const applyTheme = (mode: ThemeMode) => {
    const root = document.documentElement;
    // home, partners and terms pages: always light
    if (mode === 'dark' && !isLightOnly(window.location.pathname)) {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      root.style.colorScheme = 'light';
    }
  };

  useEffect(() => {
    const h = setTimeout(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setThemeState(savedTheme);
        applyTheme(savedTheme);
        writeCookie(savedTheme); // older sessions only had localStorage
      } else {
        applyTheme('light');
      }
    } catch {
      applyTheme('light');
    }
    setMounted(true);
    }, 0);
    return () => clearTimeout(h);
  }, []);

  // moving between a light-only page and the app: repaint with the right theme
  useEffect(() => {
    if (!mounted) return;
    applyTheme(lightOnly ? 'light' : theme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightOnly, mounted]);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
      writeCookie(mode);
    } catch (e) {
      console.warn('Failed to persist theme preference:', e);
    }
    applyTheme(mode);
  };

  const toggleTheme = () => {
    const nextMode = theme === 'dark' ? 'light' : 'dark';
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!doc.startViewTransition || reduce) {
      setTheme(nextMode);
      return;
    }
    // soft dissolve: old theme blurs away while the new one settles in
    const t = doc.startViewTransition(() => {
      flushSync(() => setTheme(nextMode));
    });
    t.finished.catch(() => {});
    t.ready.then(() => {
      const opts = { duration: 750, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' as const };
      document.documentElement.animate(
        { opacity: [1, 0], filter: ['blur(0px) brightness(1)', `blur(8px) brightness(${nextMode === 'dark' ? 0.7 : 1.15})`], transform: ['scale(1)', 'scale(1.015)'] },
        { ...opts, pseudoElement: '::view-transition-old(root)' },
      );
      document.documentElement.animate(
        { opacity: [0, 1], filter: ['blur(8px)', 'blur(0px)'], transform: ['scale(0.985)', 'scale(1)'] },
        { ...opts, pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => {});
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
