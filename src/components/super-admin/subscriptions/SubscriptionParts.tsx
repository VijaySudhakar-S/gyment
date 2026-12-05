'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { dashItem } from '@/components/shared/DashboardKit';
import { SubscriptionItem } from '@/lib/api/superadmin/subscriptions.api';

export const isDue = (s: SubscriptionItem) => (s.amountDue ?? 0) > 0 && s.status !== 'CANCELLED';

export function BillingTile({
  icon: Icon,
  label,
  value,
  hint,
  tone,
  active,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  hint: string;
  tone: 'green' | 'amber' | 'red' | 'neutral';
  active?: boolean;
  onClick?: () => void;
}) {
  const toneCls = {
    green: 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
    red: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300',
    neutral: 'bg-gyment-bg text-gyment-text dark:bg-white/[0.06] dark:text-white',
  }[tone];
  return (
    <motion.button
      type="button"
      variants={dashItem}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`g-card text-left p-3.5 flex items-center gap-3 min-w-0 cursor-pointer transition-[border-color] ${active ? '!border-primary' : ''}`}
    >
      <span className={`w-10 h-10 shrink-0 rounded-[13px] flex items-center justify-center ${toneCls}`}>
        <Icon className="w-[18px] h-[18px]" />
      </span>
      <span className="min-w-0">
        <span className="block text-[19px] font-semibold leading-tight tracking-tight text-gyment-text tabular-nums truncate">{value}</span>
        <span className="block text-[12px] text-gyment-muted truncate">
          {label} · {hint}
        </span>
      </span>
    </motion.button>
  );
}
