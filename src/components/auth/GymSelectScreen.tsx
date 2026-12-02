'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, AlertTriangle, XCircle, Clock, ChevronRight, MapPin } from 'lucide-react';
import type { GymSelectionResponseData, GymSelectionOption } from '@/types/auth';
import { authItem, authStagger } from './AuthShell';

interface Props {
  data: GymSelectionResponseData;
  onSelect: (gymId: string) => void;
  onBack: () => void;
  loading: boolean;
}

function statusBadge(option: GymSelectionOption) {
  const sub = option.subscription;
  if (option.gymStatus === 'SUSPENDED') {
    return { icon: AlertTriangle, label: 'Suspended', cls: 'text-warning bg-warning-light' };
  }
  if (!sub) {
    return { icon: XCircle, label: 'No active plan', cls: 'text-danger bg-danger-light' };
  }
  if (sub.status === 'ACTIVE') {
    return { icon: CheckCircle2, label: 'Active', cls: 'text-primary bg-primary-light' };
  }
  if (sub.status === 'TRIAL') {
    return { icon: Clock, label: 'Trial', cls: 'text-info bg-info-light' };
  }
  return { icon: XCircle, label: sub.status, cls: 'text-gyment-muted bg-gyment-bg' };
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

const formatRole = (role: string) =>
  role
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');

export function GymSelectScreen({ data, onSelect, onBack, loading }: Props) {
  const [pendingId, setPendingId] = useState<string | null>(null);

  const isSelectable = (opt: GymSelectionOption) =>
    opt.gymStatus !== 'SUSPENDED' && opt.gymStatus !== 'INACTIVE' && opt.subscription !== null;

  const choose = (gym: GymSelectionOption) => {
    if (!isSelectable(gym) || loading) return;
    setPendingId(gym.gymId);
    onSelect(gym.gymId);
  };

  return (
    <motion.div variants={authStagger} initial="hidden" animate="show" exit="exit">
      <motion.div variants={authItem} className="text-center mb-7">
        <h1 className="text-[28px] sm:text-[30px] font-extrabold tracking-[-0.025em] text-gyment-text dark:text-white">
          Choose a gym
        </h1>
        <p className="mt-1.5 text-[14px] text-gyment-muted dark:text-stone-400">
          Hi <span className="font-semibold text-gyment-text dark:text-white">{data.userName}</span>, your account
          manages {data.gyms.length} gyms.
        </p>
      </motion.div>

      <div className="space-y-2.5 max-h-[min(420px,55dvh)] overflow-y-auto -mx-1 px-1 py-1">
        {data.gyms.map((gym) => {
          const badge = statusBadge(gym);
          const BadgeIcon = badge.icon;
          const selectable = isSelectable(gym);
          const pending = loading && pendingId === gym.gymId;

          return (
            <motion.button
              key={gym.gymId}
              variants={authItem}
              type="button"
              disabled={!selectable || loading}
              onClick={() => choose(gym)}
              whileHover={selectable && !loading ? { y: -2 } : undefined}
              whileTap={selectable && !loading ? { scale: 0.99 } : undefined}
              className={`group w-full text-left rounded-2xl border p-3.5 flex items-center gap-3.5 transition-[border-color,box-shadow,background-color] duration-200 ${
                selectable
                  ? 'bg-white dark:bg-white/[0.03] border-gyment-border dark:border-white/10 hover:border-primary/50 hover:shadow-[0_12px_28px_-16px_rgba(47,174,104,0.55)] cursor-pointer'
                  : 'bg-gyment-bg dark:bg-white/[0.02] border-gyment-border dark:border-white/5 opacity-60 cursor-not-allowed'
              } ${pending ? 'border-primary shadow-[0_0_0_4px_rgba(47,174,104,0.14)]' : ''}`}
            >
              <div
                className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center font-extrabold text-[15px] transition-colors ${
                  selectable
                    ? 'bg-primary-light text-primary group-hover:bg-primary group-hover:text-[#0B2416]'
                    : 'bg-stone-200 dark:bg-white/5 text-stone-400'
                }`}
              >
                {initials(gym.gymName)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-bold text-[14.5px] text-gyment-text dark:text-white">{gym.gymName}</span>
                  {gym.isPrimary && (
                    <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-primary">Primary</span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[12px] text-gyment-muted dark:text-stone-400 min-w-0">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{gym.location || gym.gymCode}</span>
                  <span className="shrink-0">· {formatRole(gym.role)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                    <BadgeIcon className="w-3 h-3" />
                    {badge.label}
                  </span>
                  {gym.subscription?.planName && (
                    <span className="truncate text-[11.5px] text-gyment-muted dark:text-stone-500">
                      {gym.subscription.planName} plan
                    </span>
                  )}
                </div>
              </div>

              {pending ? (
                <span className="w-5 h-5 shrink-0 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
              ) : (
                <ChevronRight
                  className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                    selectable ? 'text-stone-400 group-hover:text-primary group-hover:translate-x-1' : 'text-stone-300'
                  }`}
                />
              )}
            </motion.button>
          );
        })}
      </div>

      <motion.button
        variants={authItem}
        type="button"
        onClick={onBack}
        disabled={loading}
        className="group mt-6 w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-[13.5px] font-semibold text-gyment-muted dark:text-stone-400 hover:text-gyment-text dark:hover:text-white transition-colors cursor-pointer disabled:opacity-50"
      >
        <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" />
        Use a different account
      </motion.button>
    </motion.div>
  );
}
