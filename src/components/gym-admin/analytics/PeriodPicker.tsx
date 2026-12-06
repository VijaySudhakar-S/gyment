'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import { Check, ChevronDown, Loader2 } from 'lucide-react';

export interface Period {
  range: string;
  from?: string;
  to?: string;
  cfrom?: string;
  cto?: string;
}

const OPTIONS = [
  { value: '7d', label: 'Last 7 days' },
  { value: '28d', label: 'Last 28 days' },
  { value: 'month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: '3m', label: 'Last 3 months' },
];

const day = (s?: string) => (s ? dayjs(s).format('D MMM YYYY') : '');

/**
 * YouTube-Studio style period picker: one button showing the dates and the period name.
 * Opens a simple list; "Custom" shows a calendar. Comparison is automatic (the period before),
 * with an optional custom comparison on Advanced plans.
 */
export function PeriodPicker({ value, onChange, dates, compareText, canCompare, busy }: { value: Period; onChange: (p: Period) => void; dates?: { from: string; to: string }; compareText: string; canCompare: boolean; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'list' | 'custom' | 'compare'>('list');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (ref.current?.contains(t) || t.closest('.ant-picker-dropdown')) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const name = value.range === 'custom' ? 'Custom' : OPTIONS.find((o) => o.value === value.range)?.label ?? 'This month';
  const span = dates ? (dates.from === dates.to ? day(dates.from) : `${day(dates.from)} – ${day(dates.to)}`) : '';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setMode('list');
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="g-glass border !rounded-2xl h-12 pl-4 pr-3 min-w-[200px] sm:min-w-[220px] flex items-center gap-3 text-left cursor-pointer hover:shadow-md transition-shadow"
      >
        <span className="flex-1 min-w-0">
          <span className="block text-[11px] leading-tight text-gyment-muted truncate">{span || ' '}</span>
          <span className="block text-[14px] leading-tight font-semibold text-gyment-text truncate">{name}</span>
        </span>
        {busy ? <Loader2 className="w-4 h-4 animate-spin text-gyment-muted" /> : <ChevronDown className={`w-4 h-4 text-gyment-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#141c17] border border-gyment-text/[0.08] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.35)] p-1.5 origin-top-right"
            role="listbox"
          >
            {mode === 'list' && (
              <>
                {OPTIONS.map((o) => {
                  const on = value.range === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="option"
                      aria-selected={on}
                      onClick={() => {
                        onChange({ range: o.value, cfrom: value.cfrom, cto: value.cto });
                        setOpen(false);
                      }}
                      className={`w-full h-10 px-3 rounded-xl flex items-center justify-between text-[14px] cursor-pointer ${on ? 'bg-primary/10 text-primary-dark dark:text-primary font-semibold' : 'text-gyment-text hover:bg-gyment-text/[0.04]'}`}
                    >
                      {o.label}
                      {on && <Check className="w-4 h-4" />}
                    </button>
                  );
                })}
                <div className="my-1.5 h-px bg-gyment-text/[0.06]" />
                <button type="button" onClick={() => setMode('custom')} className={`w-full h-10 px-3 rounded-xl flex items-center justify-between text-[14px] cursor-pointer ${value.range === 'custom' ? 'bg-primary/10 text-primary-dark dark:text-primary font-semibold' : 'text-gyment-text hover:bg-gyment-text/[0.04]'}`}>
                  Pick dates…
                  {value.range === 'custom' && <Check className="w-4 h-4" />}
                </button>
                <div className="mt-1.5 px-3 py-2.5 rounded-xl bg-gyment-text/[0.03] text-[12.5px] text-gyment-muted">
                  Compared with <b className="font-semibold text-gyment-text">{compareText}</b>
                  {canCompare && (
                    <button type="button" onClick={() => setMode('compare')} className="block mt-1 text-[12.5px] font-semibold text-primary-dark dark:text-primary cursor-pointer hover:underline">
                      {value.cfrom ? 'Change comparison' : 'Compare with other dates'}
                    </button>
                  )}
                </div>
              </>
            )}

            {mode !== 'list' && (
              <div className="p-2">
                <div className="text-[13.5px] font-semibold text-gyment-text">{mode === 'custom' ? 'Show these dates' : 'Compare with these dates'}</div>
                <DatePicker.RangePicker
                  autoFocus
                  open
                  allowClear={false}
                  format="D MMM YYYY"
                  disabledDate={(x) => x.isAfter(dayjs(), 'day')}
                  defaultValue={mode === 'custom' && value.from ? [dayjs(value.from), dayjs(value.to || value.from)] : mode === 'compare' && value.cfrom ? [dayjs(value.cfrom), dayjs(value.cto || value.cfrom)] : undefined}
                  onChange={(v) => {
                    if (!v?.[0]) return;
                    const a = v[0].format('YYYY-MM-DD');
                    const b = (v[1] ?? v[0]).format('YYYY-MM-DD');
                    onChange(mode === 'custom' ? { range: 'custom', from: a, to: b, cfrom: value.cfrom, cto: value.cto } : { ...value, cfrom: a, cto: b });
                    setOpen(false);
                  }}
                  className="mt-2 w-full h-10"
                />
                <div className="mt-3 flex items-center justify-between">
                  <button type="button" onClick={() => setMode('list')} className="text-[13px] font-semibold text-gyment-muted hover:text-gyment-text cursor-pointer">← Back</button>
                  {mode === 'compare' && value.cfrom && (
                    <button type="button" onClick={() => { onChange({ ...value, cfrom: undefined, cto: undefined }); setOpen(false); }} className="text-[13px] font-semibold text-danger cursor-pointer">Use the period before</button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
