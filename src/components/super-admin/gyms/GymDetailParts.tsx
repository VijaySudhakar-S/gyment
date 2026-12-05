'use client';

import React, { useState } from 'react';
import { Tooltip } from 'antd';
import { motion } from 'framer-motion';
import { Check, Copy, RefreshCw, Repeat } from 'lucide-react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { GymData } from '@/lib/api/superadmin/gyms.api';
import { fmtDate, fmtMoney } from '@/components/super-admin/billing/BillingKit';

/** One label/value line in the side cards. */
const DAY = 86_400_000;

export function Row({ icon: Icon, label, children }: { icon?: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      {Icon && <Icon className="w-4 h-4 mt-0.5 text-gyment-muted shrink-0" />}
      <div className="min-w-0 flex-1">
        <div className="text-[11.5px] text-gyment-muted">{label}</div>
        <div className="text-[13.5px] text-gyment-text break-words">{children}</div>
      </div>
    </div>
  );
}

export function CopyChip({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Tooltip title={done ? 'Copied' : `Copy ${label}`}>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setDone(true);
            setTimeout(() => setDone(false), 1400);
          } catch {
            /* clipboard blocked */
          }
        }}
        className="inline-flex items-center gap-1.5 max-w-full font-mono text-[12.5px] text-gyment-text hover:text-primary-dark cursor-pointer"
      >
        <span className="truncate">{value}</span>
        {done ? <Check className="w-3.5 h-3.5 text-primary shrink-0" /> : <Copy className="w-3.5 h-3.5 text-gyment-muted shrink-0" />}
      </button>
    </Tooltip>
  );
}

/** Current period at a glance: plan, price, how far through, what's next. */
export function SubscriptionCard({ gym, onRenew, onUpgrade }: { gym: GymData; onRenew: () => void; onUpgrade: () => void }) {
  const s = gym.activeSubscription;
  if (!s) {
    return (
      <div className="g-card p-5">
        <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-gyment-muted">Subscription</div>
        <p className="m-0 mt-2 text-[13.5px] text-gyment-text">No active plan.</p>
        <button type="button" onClick={onRenew} className="mt-3 h-9 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> Start a plan
        </button>
      </div>
    );
  }
  const start = new Date(s.startDate).getTime();
  const end = new Date(s.renewalDate).getTime();
  const now = Date.now();
  const total = Math.max(1, Math.round((end - start) / DAY));
  const left = Math.ceil((end - now) / DAY);
  const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
  const trial = s.status === 'TRIAL';
  const grace = s.status === 'PAST_DUE';
  const expired = s.status === 'EXPIRED';
  const tone = grace || expired ? 'bg-danger' : left <= 7 ? 'bg-amber-500' : 'bg-[linear-gradient(90deg,#35c477,#1f8954)]';

  return (
    <div className="g-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-gyment-muted">Subscription</div>
        <StatusBadge status={s.status} />
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <div className="text-[22px] font-semibold tracking-tight text-gyment-text">{s.planName}</div>
        <div className="text-right">
          <span className="text-[17px] font-semibold text-gyment-text tabular-nums">{trial ? 'Free' : fmtMoney(s.listPrice ?? s.price)}</span>
          {!trial && <span className="text-[12px] text-gyment-muted">/{s.billingCycle === 'YEARLY' ? 'yr' : 'mo'}</span>}
        </div>
      </div>
      <div className="text-[12.5px] text-gyment-muted">
        {trial ? 'Free trial' : s.billingCycle === 'YEARLY' ? 'Billed yearly' : 'Billed monthly'}
        {!trial && s.listPrice != null && s.price !== s.listPrice && <> · this period {fmtMoney(s.price)}</>}
      </div>

      <div className="mt-4">
        <div className="h-2 rounded-full bg-primary/10 overflow-hidden">
          <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className={`h-full rounded-full ${tone}`} />
        </div>
        <div className="mt-2 flex items-center justify-between text-[12px] tabular-nums">
          <span className="text-gyment-muted">{fmtDate(s.startDate, false)}</span>
          <span className={`font-semibold ${grace || expired ? 'text-danger' : left <= 7 ? 'text-amber-700 dark:text-amber-300' : 'text-gyment-text'}`}>
            {expired ? 'Expired' : grace ? 'In grace period' : left <= 0 ? 'Ends today' : `${left} of ${total} days left`}
          </span>
          <span className="text-gyment-muted">{fmtDate(s.renewalDate)}</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {s.status === 'ACTIVE' && (
          <button type="button" onClick={onUpgrade} className="g-glass h-9 rounded-full border text-[12.5px] font-semibold text-gyment-text inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-primary/40">
            <Repeat className="w-3.5 h-3.5" /> Upgrade
          </button>
        )}
        <button
          type="button"
          onClick={onRenew}
          className={`${s.status === 'ACTIVE' ? '' : 'col-span-2 '}h-9 rounded-full bg-primary hover:bg-primary-dark text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer`}
        >
          <RefreshCw className="w-3.5 h-3.5" /> {trial ? 'Convert to paid' : 'Renew'}
        </button>
      </div>
    </div>
  );
}
