'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Link2 } from 'lucide-react';
import type { AccountCheck } from '@/types/team';

/** Shown under email/mobile in the Add forms: "existing account will be linked" / "already on your team". */
export function AccountNotice({ checking, account }: { checking: boolean; account: AccountCheck | null }) {
  return (
    <AnimatePresence mode="wait">
      {/* Only speak up when there is something to say — no "checking…" line, so the form never jumps. */}
      {!checking && account?.inThisGym ? (
        <motion.div key="in" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 p-3 text-[12.5px] text-red-700 dark:text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <b>{account.name}</b> is already on your team
            {account.roleHere === 'TRAINER' ? ' as a trainer' : account.roleHere === 'GYM_ADMIN' ? ' as an admin' : account.roleHere === 'RECEPTIONIST' ? ' on the front desk' : ''}. One person can have one role per gym.
          </span>
        </motion.div>
      ) : account?.exists ? (
        <motion.div key="ex" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2.5 rounded-xl bg-sky-50 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/20 p-3 text-[12.5px] text-sky-800 dark:text-sky-200">
          <Link2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <b>{account.name}</b> already has a Gyment account. It will be linked to your gym — they sign in with their current password, so you don’t need to set one.
          </span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
