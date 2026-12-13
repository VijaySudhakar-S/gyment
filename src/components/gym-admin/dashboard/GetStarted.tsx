'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import type { GymDashboard } from '@/types/gymDashboard';

const STEPS = [
  { key: 'plan', label: 'Add a plan', hint: 'Monthly, quarterly… with prices', href: '/memberships' },
  { key: 'member', label: 'Add a member', hint: 'Or import them from Excel', href: '/members?add=1' },
  { key: 'checkin', label: 'Check someone in', hint: 'At the desk or with the entrance QR', href: '/attendance' },
  { key: 'team', label: 'Invite your team', hint: 'Front desk and trainers get their own login', href: '/team' },
] as const;

/** New gym's first steps as a stepper. Disappears by itself once all four are done. */
export function GetStarted({ setup }: { setup: NonNullable<GymDashboard['setup']> }) {
  const done = STEPS.filter((s) => setup[s.key]).length;
  const nextIdx = STEPS.findIndex((s) => !setup[s.key]);
  const next = nextIdx >= 0 ? STEPS[nextIdx] : null;
  // line fills up to the next step's circle
  const fill = STEPS.length > 1 ? (Math.max(nextIdx < 0 ? STEPS.length - 1 : nextIdx, 0) / (STEPS.length - 1)) * 100 : 0;

  return (
    <section className="g-card px-5 mt-1 py-4 sm:px-6 lg:flex lg:items-center lg:gap-8">
      <div className="flex items-center justify-between gap-3 lg:block lg:shrink-0">
        <div>
          <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Get your gym ready</h2>
          <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">{done} of {STEPS.length} done · takes about 5 minutes</p>
        </div>
        {next && (
          <Link href={next.href} className="hidden sm:inline-flex lg:mt-2.5 items-center gap-1.5 rounded-full bg-[#2fae68] hover:bg-[#1f8954] !text-white text-[12.5px] font-semibold px-3.5 h-8 transition-colors">
            {next.label} <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      {/* Desktop: horizontal stepper */}
      <div className="relative mt-4 lg:mt-0 hidden sm:block flex-1 min-w-0">
        <div className="absolute left-[12.5%] right-[12.5%] top-[15px] h-[4px] rounded-full bg-gyment-text/[0.07] shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)]">
          <motion.div className="h-full rounded-full bg-[#2fae68]" initial={{ width: 0 }} animate={{ width: `${fill}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
        </div>
        <ol className="relative m-0 p-0 list-none grid grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.key} className="flex justify-center">
              <StepLink s={s} i={i} ok={setup[s.key]} isNext={i === nextIdx} />
            </li>
          ))}
        </ol>
      </div>

      {/* Mobile: vertical stepper */}
      <ol className="sm:hidden relative m-0 mt-3 p-0 list-none">
        <span className="absolute left-[14px] top-5 bottom-5 w-[3px] rounded-full bg-gyment-text/[0.07]" />
        {STEPS.map((s, i) => {
          const ok = setup[s.key];
          return (
            <li key={s.key} className="relative">
              <Link href={s.href} className="flex items-center gap-3 py-1.5 !text-gyment-text">
                <Dot i={i} ok={ok} isNext={i === nextIdx} />
                <span className="min-w-0">
                  <span className={`block text-[14px] font-semibold ${ok ? 'text-gyment-muted' : ''}`}>{s.label}</span>
                  <span className="block text-[12px] text-gyment-muted truncate">{s.hint}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StepLink({ s, i, ok, isNext }: { s: (typeof STEPS)[number]; i: number; ok: boolean; isNext: boolean }) {
  return (
    <Link href={s.href} title={s.hint} className="group flex flex-col items-center text-center px-1 !text-gyment-text">
      <Dot i={i} ok={ok} isNext={isNext} />
      <span className={`mt-1.5 text-[12.5px] font-semibold whitespace-nowrap ${ok ? 'text-gyment-muted' : isNext ? 'text-[#1f8954]' : ''}`}>{s.label}</span>
          </Link>
  );
}

function Dot({ i, ok, isNext }: { i: number; ok: boolean; isNext: boolean }) {
  return (
    <span className="relative z-[1] w-[32px] h-[32px] shrink-0 rounded-full bg-white dark:bg-[#1b2420] p-[3px] shadow-[0_2px_6px_rgba(0,0,0,0.12),inset_0_-1px_0_rgba(0,0,0,0.05)]">
      {isNext && <motion.span className="absolute inset-0 rounded-full ring-2 ring-[#2fae68]/50" animate={{ scale: [1, 1.18, 1], opacity: [0.8, 0, 0.8] }} transition={{ duration: 2, repeat: Infinity }} />}
      <span
        className={`w-full h-full rounded-full flex items-center justify-center text-[13px] font-semibold tabular-nums transition-colors ${
          ok ? 'bg-gradient-to-b from-[#3cc47b] to-[#1f8954] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
            : isNext ? 'bg-white dark:bg-white/[0.06] text-[#1f8954] ring-2 ring-[#2fae68]'
            : 'bg-gyment-text/[0.05] text-gyment-muted'
        }`}
      >
        {ok ? <Check className="w-3.5 h-3.5" strokeWidth={3.5} /> : i + 1}
      </span>
    </span>
  );
}
