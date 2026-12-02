'use client';

import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Eye, EyeOff, type LucideIcon } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Floating-label input                                                */
/* ------------------------------------------------------------------ */

interface AuthInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string;
  icon: LucideIcon;
  invalid?: boolean;
  endAdornment?: React.ReactNode;
}

export const AuthInput = React.forwardRef<HTMLInputElement, AuthInputProps>(function AuthInput(
  { label, icon: Icon, invalid, endAdornment, id, className = '', ...rest },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div
      className={`group relative rounded-2xl transition-shadow duration-300 focus-within:shadow-[0_0_0_4px_rgba(47,174,104,0.14)] ${
        invalid ? 'shadow-[0_0_0_4px_rgba(197,67,46,0.10)]' : ''
      }`}
    >
      <Icon
        aria-hidden
        className={`absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] transition-colors duration-200 pointer-events-none ${
          invalid ? 'text-danger' : 'text-stone-400 dark:text-stone-500 group-focus-within:text-primary'
        }`}
      />
      <input
        ref={ref}
        id={inputId}
        placeholder=" "
        aria-invalid={invalid || undefined}
        className={`auth-input peer block w-full h-14 rounded-2xl border bg-gyment-bg dark:bg-white/[0.04] pl-11 ${
          endAdornment ? 'pr-12' : 'pr-4'
        } pt-[22px] pb-[6px] text-[16px] sm:text-[15px] font-medium text-gyment-text dark:text-white outline-none transition-[border-color,background-color] duration-200 hover:border-stone-300 dark:hover:border-white/20 focus:bg-white dark:focus:bg-white/[0.06] ${
          invalid
            ? 'border-danger/60 focus:border-danger'
            : 'border-gyment-border dark:border-white/10 focus:border-primary'
        } ${className}`}
        {...rest}
      />
      <label
        htmlFor={inputId}
        className={`pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 text-[14.5px] transition-all duration-200 ease-out
          peer-focus:top-[17px] peer-focus:text-[11px] peer-focus:font-semibold peer-focus:tracking-wide
          peer-[:not(:placeholder-shown)]:top-[17px] peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-semibold peer-[:not(:placeholder-shown)]:tracking-wide
          peer-autofill:top-[17px] peer-autofill:text-[11px] peer-autofill:font-semibold ${
            invalid
              ? 'text-danger'
              : 'text-stone-500 dark:text-stone-400 peer-focus:text-primary'
          }`}
      >
        {label}
      </label>
      {endAdornment && (
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">{endAdornment}</div>
      )}
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Password input with animated visibility toggle                      */
/* ------------------------------------------------------------------ */

type PasswordInputProps = Omit<AuthInputProps, 'type' | 'endAdornment'>;

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(
  props,
  ref
) {
  const [visible, setVisible] = useState(false);
  return (
    <AuthInput
      ref={ref}
      {...props}
      type={visible ? 'text' : 'password'}
      endAdornment={
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-400 hover:text-gyment-text dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={visible ? 'hide' : 'show'}
              initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
              transition={{ duration: 0.16 }}
              className="flex"
            >
              {visible ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
            </motion.span>
          </AnimatePresence>
        </button>
      }
    />
  );
});

/* ------------------------------------------------------------------ */
/* Primary submit button                                               */
/* ------------------------------------------------------------------ */

interface AuthButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingLabel?: string;
}

export function AuthButton({ loading, loadingLabel = 'Signing in…', children, disabled, className = '', ...rest }: AuthButtonProps) {
  return (
    <motion.button
      whileTap={disabled || loading ? undefined : { scale: 0.98 }}
      disabled={disabled || loading}
      className={`auth-btn group relative w-full h-13.5 overflow-hidden rounded-2xl bg-primary text-white font-bold text-[15px] lg:text-lg cursor-pointer
        shadow-[0_12px_28px_-12px_rgba(47,174,104,0.75)] transition-[background-color,box-shadow,transform] duration-200
        hover:bg-[#34bf72] hover:shadow-[0_16px_36px_-12px_rgba(47,174,104,0.9)] hover:-translate-y-px
        focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30
       disabled:opacity-70 disabled:hover:translate-y-0 ${className}`}
      {...(rest as React.ComponentProps<typeof motion.button>)}
    >
      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.span
            key="loading"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="flex items-center justify-center gap-2.5"
          >
            <span className="w-4 h-4 rounded-full border-2 border-[#0B2416]/25 border-t-[#0B2416] animate-spin" />
            {loadingLabel}
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="flex items-center justify-center gap-2"
          >
            {children}
            <ArrowRight className="w-[18px] h-[18px] transition-transform duration-200 group-hover:translate-x-1" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

/* ------------------------------------------------------------------ */
/* Inline error banner (shakes when a new error arrives)               */
/* ------------------------------------------------------------------ */

export function AuthError({ message, children }: { message: string | null; children?: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          key={message}
          role="alert"
          initial={{ opacity: 0, height: 0, x: 0 }}
          animate={{ opacity: 1, height: 'auto', x: [0, -6, 6, -4, 4, 0] }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="overflow-hidden"
        >
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-danger/20 bg-danger-light px-4 py-3">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-danger" />
            <div className="text-[13px] leading-snug text-danger">
              {message}
              {children}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
