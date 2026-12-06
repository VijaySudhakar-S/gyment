'use client';

import React from 'react';

/** One grey placeholder block with a soft shine. Size it with className. */
export const Bone = ({ className = '' }: { className?: string }) => <span aria-hidden className={`g-bone ${className}`} />;

/** Rows shaped like a list row: avatar, name + detail, a chip, and a button on the right. */
export function RowsSkeleton({ rows = 5, avatar = true, padded = true }: { rows?: number; avatar?: boolean; padded?: boolean }) {
  return (
    <div className="divide-y divide-gyment-text/[0.06]" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className={`flex items-center gap-3 ${padded ? 'px-4 sm:px-5' : 'px-1'} py-3.5`} style={{ opacity: 1 - i * 0.12 }}>
          {avatar && <Bone className="w-10 h-10 !rounded-full shrink-0" />}
          <div className="flex-1 min-w-0 space-y-2">
            <Bone className="h-3.5 w-36 max-w-[60%]" />
            <Bone className="h-3 w-56 max-w-[80%]" />
          </div>
          <Bone className="hidden md:block h-6 w-20 !rounded-full" />
          <Bone className="hidden sm:block h-9 w-24 !rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Membership plan cards. */
export function PlanCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="g-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2"><Bone className="h-4 w-32" /><Bone className="h-3 w-20" /></div>
            <Bone className="h-6 w-16 !rounded-full" />
          </div>
          <Bone className="mt-6 h-8 w-28" />
          <div className="mt-5 space-y-2.5"><Bone className="h-3 w-44" /><Bone className="h-3 w-36" /><Bone className="h-3 w-40" /></div>
          <div className="mt-6 flex gap-2"><Bone className="h-9 flex-1 !rounded-xl" /><Bone className="h-9 w-9 !rounded-xl" /></div>
        </div>
      ))}
    </div>
  );
}

/** Small number tiles in a row. */
export function TilesSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }} aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl bg-gyment-text/[0.03] p-3.5 space-y-2"><Bone className="h-3 w-12" /><Bone className="h-6 w-10" /></div>
      ))}
    </div>
  );
}

/** Member profile: header card, plan card, tabs and content. */
export function ProfileSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="g-card p-5 sm:p-6 flex flex-wrap items-center gap-4">
        <Bone className="w-16 h-16 !rounded-2xl" />
        <div className="flex-1 min-w-[180px] space-y-2.5"><Bone className="h-5 w-48" /><Bone className="h-3.5 w-64 max-w-full" /><div className="flex gap-2"><Bone className="h-6 w-20 !rounded-full" /><Bone className="h-6 w-24 !rounded-full" /></div></div>
        <div className="flex gap-2"><Bone className="h-10 w-28 !rounded-full" /><Bone className="h-10 w-10 !rounded-full" /></div>
      </div>
      <div className="g-card p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="space-y-2"><Bone className="h-3 w-16" /><Bone className="h-5 w-24" /></div>)}
      </div>
      <div className="flex gap-2">{[0, 1, 2, 3].map((i) => <Bone key={i} className="h-9 w-24 !rounded-full" />)}</div>
      <div className="g-card p-0 overflow-hidden"><RowsSkeleton rows={4} /></div>
    </div>
  );
}
