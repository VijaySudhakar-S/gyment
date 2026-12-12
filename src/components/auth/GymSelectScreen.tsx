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
  // same words as the login page: a lapsed trial or plan is "Paused"
  if (option.gymStatus === 'INACTIVE') {
    return { icon: XCircle, label: 'Inactive', cls: 'text-gyment-muted bg-gyment-text/[0.06]' };
  }
  if (option.gymStatus === 'SUSPENDED' || !sub) {
    return { icon: AlertTriangle, label: 'Paused', cls: 'text-warning bg-warning-light' };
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

  // paused gyms can still be tapped: the login page then explains why and shows how to contact us
  const isSelectable = (opt: GymSelectionOption) => opt.gymStatus !== 'INACTIVE';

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
          Hi {data.userName.split(' ')[0]}, which gym do you want to open?
        </p>
      </motion.div>

      <div className="space-y-3 max-h-[min(440px,58dvh)] overflow-y-auto -mx-2 px-2 py-2">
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
              whileHover={selectable && !loading ? { y: -3 } : undefined}
              whileTap={selectable && !loading ? { scale: 0.985 } : undefined}
              className={`group relative overflow-hidden w-full text-left rounded-[22px] border p-4 flex items-center gap-4 transition-[border-color,box-shadow] duration-300 ${
                selectable
                  ? 'bg-white/90 dark:bg-white/[0.04] backdrop-blur border-white dark:border-white/10 shadow-[0_10px_30px_-20px_rgba(16,60,36,0.45)] hover:border-primary/40 hover:shadow-[0_20px_40px_-20px_rgba(47,174,104,0.6)] cursor-pointer'
                  : 'bg-white/50 dark:bg-white/[0.02] border-gyment-border dark:border-white/5 opacity-60 cursor-not-allowed'
              } ${pending ? '!border-primary shadow-[0_0_0_4px_rgba(47,174,104,0.15)]' : ''}`}
            >
              {/* soft green wash that slides in on hover */}
              {selectable && (
                <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#2fae68]/10 via-[#a7f3c5]/10 to-transparent -translate-x-full group-hover:translate-x-0 transition-transform duration-500 ease-out" />
              )}

              <div
                className={`relative w-13 h-13 shrink-0 rounded-2xl flex items-center justify-center text-[18px] font-extrabold text-white transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 ${
                  selectable ? 'app-sidebar-surface shadow-[0_10px_20px_-10px_rgba(31,137,84,0.8)]' : 'bg-stone-300 dark:bg-white/10'
                }`}
              >
                {initials(gym.gymName)}
              </div>

              <div className="relative flex-1 min-w-0">
                <div className="truncate font-bold text-[16px] tracking-[-0.01em] text-gyment-text dark:text-white">{gym.gymName}</div>
                <div className="mt-0.5 flex items-center gap-1 text-[12.5px] text-gyment-muted dark:text-stone-400 min-w-0">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{gym.location || gym.gymCode}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                    <BadgeIcon className="w-3 h-3" />
                    {badge.label}
                  </span>
                  {gym.subscription?.planName && (
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-medium bg-gyment-text/[0.05] dark:bg-white/[0.06] text-gyment-muted">{gym.subscription.planName}</span>
                  )}
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-medium bg-gyment-text/[0.05] dark:bg-white/[0.06] text-gyment-muted">{formatRole(gym.role)}</span>
                </div>
              </div>

              <span
                className={`relative w-9 h-9 shrink-0 rounded-full flex items-center justify-center transition-all duration-300 ${
                  selectable ? 'bg-primary/10 text-primary-dark group-hover:bg-primary group-hover:text-white group-hover:shadow-[0_8px_18px_-8px_rgba(47,174,104,0.9)]' : 'bg-stone-100 dark:bg-white/5 text-stone-300'
                }`}
              >
                {pending ? (
                  <span className="w-4 h-4 rounded-full border-2 border-current/30 border-t-current animate-spin" />
                ) : (
                  <ChevronRight className="w-4.5 h-4.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                )}
              </span>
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
