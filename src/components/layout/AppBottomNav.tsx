'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { MoreHorizontal } from 'lucide-react';
import type { AppNavItem } from './AppSidebar';

interface AppBottomNavProps {
  portalId: string;
  items: AppNavItem[];
  isActive: (href: string) => boolean;
  onMore: () => void;
}

/**
 * Floating pill navigation for phones and small tablets (gym admin, front desk, super admin) —
 * same look as the trainer app: icons only, the active tab opens up into a white pill with its name.
 */
export function AppBottomNav({ portalId, items, isActive, onMore }: AppBottomNavProps) {
  const anyActive = items.some((i) => isActive(i.href));
  return (
    <nav aria-label="Primary" className="md:hidden fixed inset-x-0 z-40 bottom-[calc(0.9rem+env(safe-area-inset-bottom,0px))] flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full p-1.5 app-sidebar-surface shadow-[0_16px_36px_-14px_rgba(31,137,84,0.7)]">
        {items.map((item) => {
          const Icon = item.icon;
          const on = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={on ? 'page' : undefined}
              className={`relative flex items-center justify-center h-12 rounded-full transition-colors active:scale-95 ${on ? 'px-4 text-primary-dark' : 'w-12 text-white/80 hover:text-white'}`}
            >
              {on && <motion.span layoutId={`${portalId}-bottom-pill`} transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-white" />}
              <Icon className={`relative w-5 h-5 ${on ? 'stroke-[2.3]' : ''}`} />
              {on && (
                <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} className="relative ml-2 text-[13px] font-semibold whitespace-nowrap overflow-hidden">
                  {item.label}
                </motion.span>
              )}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMore}
          aria-label="More"
          className={`relative flex items-center justify-center h-12 rounded-full active:scale-95 cursor-pointer ${!anyActive ? 'px-4 text-primary-dark' : 'w-12 text-white/80 hover:text-white'}`}
        >
          {!anyActive && <motion.span layoutId={`${portalId}-bottom-pill`} transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-white" />}
          <MoreHorizontal className="relative w-5 h-5" />
          {!anyActive && <span className="relative ml-2 text-[13px] font-semibold whitespace-nowrap">More</span>}
        </button>
      </div>
    </nav>
  );
}
