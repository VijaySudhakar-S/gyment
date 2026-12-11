'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Loader2, Search, X } from 'lucide-react';
import type { ListToolbarProps } from '@/types/listUi';

/** Search box (debounced by the caller) + filter pills with counts. */
export function ListToolbar<V extends string>({ search, onSearch, placeholder, filter, onFilter, filters, right, id, searching }: ListToolbarProps<V> & { searching?: boolean }) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center gap-3">
      <div className="relative w-full lg:w-[260px] xl:w-[300px] lg:shrink-0">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gyment-muted pointer-events-none" />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full h-10 pl-10 pr-10 rounded-full border border-primary/15 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[14px] text-gyment-text placeholder:text-gyment-muted/70 outline-none focus:border-primary focus:shadow-[0_0_0_3px_rgba(47,174,104,0.12)] transition-[border-color,box-shadow]"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
          {searching ? (
            <Loader2 className="w-4 h-4 mr-1.5 animate-spin text-gyment-muted" />
          ) : search ? (
            <button type="button" onClick={() => onSearch('')} aria-label="Clear search" className="w-7 h-7 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-primary/10 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </span>
      </div>

      {filters.length > 0 && (
      <div className="-mx-4 px-4 lg:mx-0 lg:px-0 overflow-x-auto [scrollbar-width:none]">
        <div className="inline-flex p-1 rounded-full g-glass border">
          {filters.map((f) => {
            const active = f.value === filter;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => onFilter(f.value)}
                className={`relative h-8 px-3.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${active ? 'text-white' : 'text-gyment-muted hover:text-gyment-text'}`}
              >
                {active && <motion.span layoutId={`${id}-filter`} transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-full bg-primary" />}
                <span className="relative">
                  {f.label}
                  {f.count !== undefined && <span className={`ml-1.5 tabular-nums ${active ? 'text-white/80' : 'text-gyment-muted/80'}`}>{f.count}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      )}
      {right && <div className={filters.length ? 'lg:ml-auto' : 'min-w-0 flex-1'}>{right}</div>}
    </div>
  );
}
