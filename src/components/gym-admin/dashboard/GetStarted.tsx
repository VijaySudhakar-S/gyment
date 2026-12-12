'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Check, ChevronRight, CreditCard, ScanLine, UserPlus, UsersRound } from 'lucide-react';
import type { GymDashboard } from '@/types/gymDashboard';

const STEPS = [
  { key: 'plan', label: 'Add a membership plan', hint: 'Monthly, quarterly… with prices', href: '/memberships', icon: CreditCard },
  { key: 'member', label: 'Add your first member', hint: 'Or import them from Excel', href: '/members?add=1', icon: UserPlus },
  { key: 'checkin', label: 'Check someone in', hint: 'At the desk or with the entrance QR', href: '/attendance', icon: ScanLine },
  { key: 'team', label: 'Invite your team', hint: 'Front desk and trainers get their own login', href: '/team', icon: UsersRound },
] as const;

/** New gym's first steps. Disappears by itself once all four are done. */
export function GetStarted({ setup }: { setup: NonNullable<GymDashboard['setup']> }) {
  const done = STEPS.filter((s) => setup[s.key]).length;
  const next = STEPS.find((s) => !setup[s.key]);
  return (
    <section className="g-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Get your gym ready</h2>
          <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">{done} of {STEPS.length} done · takes about 5 minutes</p>
        </div>
        <span className="text-[13px] font-semibold tabular-nums text-[#1f8954]">{Math.round((done / STEPS.length) * 100)}%</span>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-[#2fae68]/12 overflow-hidden">
        <motion.div className="h-full rounded-full bg-[#2fae68]" initial={{ width: 0 }} animate={{ width: `${(done / STEPS.length) * 100}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      </div>
      <ul className="m-0 mt-4 p-0 list-none grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {STEPS.map((s) => {
          const ok = setup[s.key];
          const Icon = s.icon;
          const isNext = next?.key === s.key;
          return (
            <li key={s.key}>
              <Link
                href={s.href}
                className={`group h-full flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
                  ok ? 'border-transparent bg-[#2fae68]/[0.06] !text-gyment-muted' : isNext ? 'border-[#2fae68]/35 bg-white/80 dark:bg-white/[0.04] !text-gyment-text shadow-[0_10px_24px_-18px_rgba(31,137,84,0.7)]' : 'border-gyment-text/[0.06] bg-white/60 dark:bg-white/[0.02] !text-gyment-text hover:border-[#2fae68]/30'
                }`}
              >
                <span className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center ${ok ? 'bg-[#2fae68] text-white' : 'bg-[#2fae68]/12 text-[#1f8954]'}`}>
                  {ok ? <Check className="w-4.5 h-4.5" strokeWidth={3} /> : <Icon className="w-4.5 h-4.5" />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className={`block text-[13.5px] font-semibold truncate ${ok ? 'line-through decoration-gyment-muted/50' : ''}`}>{s.label}</span>
                  <span className="block text-[12px] text-gyment-muted truncate">{s.hint}</span>
                </span>
                {!ok && <ChevronRight className="w-4 h-4 text-gyment-muted group-hover:translate-x-0.5 transition-transform" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
