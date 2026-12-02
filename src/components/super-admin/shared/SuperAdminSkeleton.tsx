'use client';

import React from 'react';
import { SkeletonBlock } from '@/components/shared/skeletons/SkeletonBase';
import { AppBackdrop } from '@/components/layout/AppBackdrop';

/** Shown while the Super Admin session is being validated. Mirrors the app shell. */
export const SuperAdminSkeleton: React.FC = () => {
  return (
    <div className="relative flex min-h-dvh bg-gyment-bg text-gyment-text select-none">
      <AppBackdrop />
      <aside className="relative hidden md:block w-[260px] shrink-0 h-dvh sticky top-0 p-3 pr-0">
        <div className="app-sidebar-surface h-full rounded-[26px] p-5 flex flex-col">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[11px] bg-white/90" />
            <div className="h-4 w-24 rounded bg-white/20" />
          </div>
          <div className="mt-5 h-14 rounded-2xl bg-white/[0.07]" />
          <div className="mt-5 space-y-2 flex-1">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className={`h-11 rounded-2xl ${i === 0 ? 'bg-primary/70' : 'bg-white/[0.05]'}`} />
            ))}
          </div>
          <div className="h-14 rounded-2xl bg-white/[0.07]" />
        </div>
      </aside>

      <div className="relative flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBlock className="h-7 w-56 rounded-lg" />
            <SkeletonBlock className="h-3.5 w-72 rounded hidden sm:block" />
          </div>
          <div className="flex gap-2">
            <SkeletonBlock className="w-10 h-10 rounded-full" />
            <SkeletonBlock className="w-10 h-10 rounded-full" />
          </div>
        </div>
        <div className="mt-6 grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 h-[260px] rounded-[26px] bg-primary/25 animate-pulse" />
          <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-[122px] rounded-[22px]" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
