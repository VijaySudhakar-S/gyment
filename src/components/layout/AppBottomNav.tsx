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

/** Floating pill navigation for phones and small tablets. */
export function AppBottomNav({ portalId, items, isActive, onMore }: AppBottomNavProps) {
  return (
    <nav
      aria-label="Primary"
      className="md:hidden fixed inset-x-3 z-40 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
    >
      <div className="mx-auto max-w-110 flex items-center justify-between gap-1 rounded-[22px] p-1.5 app-sidebar-surface border border-white/8">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 h-13 rounded-[18px] text-[10.5px] font-semibold transition-colors ${
                active ? 'text-white' : 'text-white/85'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`${portalId}-bottom-pill`}
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  className="absolute inset-0 rounded-[18px] bg-white/20"
                />
              )}
              <Icon className={`relative w-4.75 h-4.75 ${active ? 'stroke-[2.1] text-white' : 'stroke-[1.8]'}`} />
              <span className={`relative leading-none ${item.locked ? 'opacity-60' : ''}`}>{item.label}{item.locked ? ' 🔒' : ''}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMore}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 h-13 rounded-[18px] text-[10.5px] font-semibold text-white/60 active:text-white cursor-pointer"
        >
          <MoreHorizontal className="w-4.75 h-4.75" />
          <span className="leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}
