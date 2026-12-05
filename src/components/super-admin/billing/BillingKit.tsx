'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Smartphone, Landmark, Banknote, FileText, CreditCard, CircleDot, Zap } from 'lucide-react';
import type { BillingFlag, InvoicePaymentStatus, PaymentMethod } from '@/types/subscription';

/** ₹1,234 or ₹1,234.50 — keeps paise when there are any. */
// Formatters live in lib/formatters; re-exported here so existing imports keep working.
export { fmtMoney, fmtDate, todayIST } from '@/lib/formatters';

export const METHOD_META: Record<PaymentMethod, { label: string; short: string; icon: React.ElementType; refLabel: string; refPlaceholder: string; needsRef: boolean }> = {
  UPI: { label: 'UPI', short: 'UPI', icon: Smartphone, refLabel: 'UPI transaction ID', refPlaceholder: 'e.g. 412345678901', needsRef: true },
  BANK_TRANSFER: { label: 'Bank transfer', short: 'Bank', icon: Landmark, refLabel: 'UTR / reference no.', refPlaceholder: 'e.g. HDFCN52026120512345', needsRef: true },
  CASH: { label: 'Cash', short: 'Cash', icon: Banknote, refLabel: 'Receipt no. (optional)', refPlaceholder: 'Optional', needsRef: false },
  CHEQUE: { label: 'Cheque', short: 'Cheque', icon: FileText, refLabel: 'Cheque number', refPlaceholder: 'e.g. 000123', needsRef: true },
  CARD: { label: 'Card', short: 'Card', icon: CreditCard, refLabel: 'Card transaction ID', refPlaceholder: 'e.g. POS approval code', needsRef: true },
  RAZORPAY: { label: 'Razorpay', short: 'Razorpay', icon: Zap, refLabel: 'Payment ID', refPlaceholder: 'pay_…', needsRef: true },
  OTHER: { label: 'Other', short: 'Other', icon: CircleDot, refLabel: 'Reference (optional)', refPlaceholder: 'Optional', needsRef: false },
};

export const MANUAL_METHODS: PaymentMethod[] = ['UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD', 'OTHER'];

const FLAG_META: Record<BillingFlag, { label: string; cls: string; dot: string }> = {
  PAID: { label: 'Paid', cls: 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary', dot: 'bg-primary' },
  FREE: { label: 'Free', cls: 'bg-stone-100 text-stone-600 dark:bg-white/[0.06] dark:text-stone-300', dot: 'bg-stone-400' },
  NOT_BILLED: { label: 'Not billed', cls: 'bg-stone-100 text-stone-500 dark:bg-white/[0.06] dark:text-stone-400', dot: 'bg-stone-300' },
  WAIVED: { label: 'Waived', cls: 'bg-stone-100 text-stone-600 dark:bg-white/[0.06] dark:text-stone-300', dot: 'bg-stone-400' },
  PENDING: { label: 'Pending', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300', dot: 'bg-amber-500' },
  PARTIAL: { label: 'Part paid', cls: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300', dot: 'bg-sky-500' },
  DUE_SOON: { label: 'Renewal due', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300', dot: 'bg-amber-500' },
  OVERDUE: { label: 'Overdue', cls: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300', dot: 'bg-red-500' },
};

export function PaymentFlag({ flag, pulse = true }: { flag: BillingFlag | InvoicePaymentStatus; pulse?: boolean }) {
  const m = FLAG_META[flag as BillingFlag] ?? FLAG_META.PENDING;
  const live = pulse && flag === 'OVERDUE';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap ${m.cls}`}>
      <span className="relative flex w-1.5 h-1.5">
        {live && <span className={`absolute inset-0 rounded-full ${m.dot} animate-ping opacity-60`} />}
        <span className={`relative w-1.5 h-1.5 rounded-full ${m.dot}`} />
      </span>
      {m.label}
    </span>
  );
}

/** Paid vs total bar. */
export function PaidBar({ paid, total }: { paid: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 100;
  return (
    <div className="h-1.5 w-full rounded-full bg-primary/10 overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="h-full rounded-full bg-[linear-gradient(90deg,#35c477,#1f8954)]"
      />
    </div>
  );
}

/** Six-up payment method picker. */
export function MethodPicker({ value, onChange }: { value: PaymentMethod; onChange: (m: PaymentMethod) => void }) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
      {MANUAL_METHODS.map((m) => {
        const meta = METHOD_META[m];
        const Icon = meta.icon;
        const active = value === m;
        return (
          <motion.button
            key={m}
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => onChange(m)}
            className={`relative h-[58px] rounded-xl border flex flex-col items-center justify-center gap-1 text-[11.5px] font-semibold cursor-pointer transition-colors ${
              active
                ? 'border-primary text-primary-dark dark:text-primary bg-primary-light/80 dark:bg-primary/15'
                : 'border-primary/15 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] text-gyment-muted hover:text-gyment-text hover:border-primary/35'
            }`}
          >
            <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
            {meta.short}
          </motion.button>
        );
      })}
    </div>
  );
}

/** Label/value row used in summaries. */
export function SummaryRow({ label, value, strong }: { label: React.ReactNode; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[13px]">
      <span className="text-gyment-muted">{label}</span>
      <span className={`tabular-nums ${strong ? 'font-semibold text-gyment-text' : 'text-gyment-text'}`}>{value}</span>
    </div>
  );
}
