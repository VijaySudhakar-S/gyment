'use client';

import React from 'react';
import { Modal } from 'antd';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { PhoneSheet, useIsPhone } from './PhoneSheet';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  width?: number;
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** Max height of the scrollable body */
  bodyMaxHeight?: string;
}

/**
 * Shared modal frame: plain header, soft brand-green wash, blurred page behind,
 * frosted footer. Used by the Super Admin modals so they look identical.
 */
export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  width = 560,
  footer,
  children,
  bodyMaxHeight = 'calc(100dvh - 200px)',
}: ModalShellProps) {
  const phone = useIsPhone();
  const inner = (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden dark:opacity-40">
        <div className="absolute inset-x-0 top-0 h-40 bg-[linear-gradient(180deg,rgba(47,174,104,0.16)_0%,rgba(47,174,104,0.05)_55%,transparent_100%)]" />
        <div
          className="app-orb app-orb-1 w-[360px] h-[360px] -top-[170px] -right-[110px]"
          style={{ backgroundImage: 'radial-gradient(circle, rgba(47,174,104,0.30) 0%, transparent 65%)' }}
        />
        <div
          className="app-orb app-orb-3 w-[320px] h-[320px] -bottom-[170px] -left-[120px]"
          style={{ backgroundImage: 'radial-gradient(circle, rgba(74,222,128,0.20) 0%, transparent 65%)' }}
        />
      </div>

      <div className="relative flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-primary/15">
        <div className="min-w-0">
          <h2 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-gyment-text truncate">{title}</h2>
          {subtitle && <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1.5 w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-gyment-bg dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
        >
          <X className="w-[18px] h-[18px]" />
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative px-6 py-5 overflow-y-auto"
        style={{ maxHeight: phone ? 'calc(94dvh - 170px)' : bodyMaxHeight }}
      >
        {children}
      </motion.div>

      {footer && (
        <div className="relative flex flex-row items-center justify-end gap-2 px-5 sm:px-6 py-3.5 sm:py-4 [&_button]:whitespace-nowrap border-t border-primary/15 bg-white/50 dark:bg-white/[0.02] backdrop-blur-sm">
          {footer}
        </div>
      )}
    </>
  );
  if (phone) {
    return (
      <PhoneSheet open={open} onClose={onClose} label={typeof title === 'string' ? title : undefined}>
        <div className="relative flex flex-col min-h-0">{inner}</div>
      </PhoneSheet>
    );
  }
  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={width}
      centered
      closable={false}
      destroyOnHidden
      styles={{
        container: { padding: 0, borderRadius: 18, overflow: 'hidden' },
        body: { padding: 0 },
        mask: { backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', background: 'rgba(10, 20, 15, 0.35)' },
      }}
    >
      {inner}
    </Modal>
  );
}

/* Shared field + button styles for modals */
export const modalLabel = 'block mb-1 text-[12.5px] font-medium text-gyment-text';
export const modalField =
  'w-full h-10 px-3.5 rounded-xl border border-primary/15 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] backdrop-blur-sm text-[16px] sm:text-[14px] text-gyment-text placeholder:text-gyment-muted/70 outline-none transition-[border-color,box-shadow] focus:border-primary focus:shadow-[0_0_0_3px_rgba(47,174,104,0.12)]';
export const modalFieldError = '!border-danger/60 focus:!shadow-[0_0_0_3px_rgba(197,67,46,0.12)]';
export const modalCancelBtn =
  'h-10 px-4 rounded-full text-[14px] font-medium text-gyment-text hover:bg-gyment-bg dark:hover:bg-white/[0.06] cursor-pointer transition-colors disabled:opacity-50';
export const modalPrimaryBtn =
  'h-10 px-5 rounded-full bg-primary hover:bg-primary-dark text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

/** Green segmented control (same as the Add User modal). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  id,
  disabled,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  id: string;
  disabled?: boolean;
}) {
  return (
    <div
      className={`grid p-1 rounded-xl bg-primary-light/60 dark:bg-primary/10 border border-primary/15 ${disabled ? 'opacity-60' : ''}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`relative h-8 rounded-lg text-[13px] font-medium transition-colors ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${
              active ? 'text-white font-semibold' : 'text-primary-dark/80 hover:text-primary-dark'
            }`}
          >
            {active && (
              <motion.span
                layoutId={id}
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                className="absolute inset-0 rounded-lg bg-[linear-gradient(135deg,#35c477_0%,#2fae68_50%,#1f8954_100%)]"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Small on/off switch. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-6 shrink-0 rounded-full transition-colors cursor-pointer ${checked ? 'bg-primary' : 'bg-stone-300 dark:bg-white/15'}`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 600, damping: 35 }}
        className={`absolute top-1 w-4 h-4 rounded-full bg-white ${checked ? 'right-1' : 'left-1'}`}
      />
    </button>
  );
}
