'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Flame, Footprints, Lock, Medal } from 'lucide-react';
import { Confetti } from '@/components/shared/Confetti';
import type { MemberBadge, MemberHome } from '@/types/memberApp';

const LOOK: Record<MemberBadge['key'], { icon: React.ComponentType<{ className?: string }>; ring: string; bg: string; fg: string }> = {
  first_visit: { icon: Footprints, ring: 'from-[#86efac] to-[#2fae68]', bg: 'bg-[#2fae68]/12', fg: 'text-[#1f8954]' },
  streak_7: { icon: Flame, ring: 'from-[#fdba74] to-[#f97316]', bg: 'bg-orange-500/12', fg: 'text-orange-500' },
  visits_30: { icon: Medal, ring: 'from-[#fde68a] to-[#eab308]', bg: 'bg-amber-400/15', fg: 'text-amber-500' },
};

const ist = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const seenKey = (code: string) => `gyment_badges_seen:${code}`;

function readSeen(code: string): string[] | null {
  try {
    const v = localStorage.getItem(seenKey(code));
    return v ? (JSON.parse(v) as string[]) : null;
  } catch {
    return null;
  }
}
function writeSeen(code: string, keys: string[]) {
  try {
    localStorage.setItem(seenKey(code), JSON.stringify(keys));
  } catch {
    /* ignore */
  }
}

/**
 * Pops a badge the first time it's earned (right after the check-in that earned it).
 * On a phone's first run, badges earned on earlier days are marked seen quietly — only fresh ones pop.
 */
export function BadgePop({ home, delay = 1600 }: { home: MemberHome; delay?: number }) {
  const [show, setShow] = useState<MemberBadge | null>(null);

  useEffect(() => {
    const earned = home.badges.filter((b) => b.earned);
    let seen = readSeen(home.memberCode);
    if (!seen) {
      const today = ist(new Date());
      const fresh = (b: MemberBadge) => b.earnedOn === today || (b.key === 'streak_7' && home.streak?.current === 7);
      seen = earned.filter((b) => !fresh(b)).map((b) => b.key);
      writeSeen(home.memberCode, seen);
    }
    const next = earned.find((b) => !seen!.includes(b.key));
    if (!next) return;
    const t = setTimeout(() => {
      setShow(next);
      writeSeen(home.memberCode, [...seen!, next.key]);
    }, delay);
    return () => clearTimeout(t);
  }, [home, delay]);

  return (
    <AnimatePresence>
      {show && <PopCard badge={show} onClose={() => setShow(null)} />}
    </AnimatePresence>
  );
}

function PopCard({ badge, onClose }: { badge: MemberBadge; onClose: () => void }) {
  const reduce = useReducedMotion();
  const look = LOOK[badge.key];
  const Icon = look.icon;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[3px] flex items-center justify-center p-6">
      <Confetti />
      <motion.div
        initial={{ scale: 0.6, y: 30, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`Badge unlocked: ${badge.title}`}
        className="relative w-full max-w-[19rem] rounded-[28px] bg-white dark:bg-[#151b18] px-6 pt-8 pb-5 text-center"
      >
        <div className="relative mx-auto w-28 h-28">
          {/* light rays */}
          {!reduce && (
            <motion.span
              aria-hidden
              className={`absolute -inset-5 rounded-full bg-gradient-to-br ${look.ring} opacity-25 blur-xl`}
              animate={{ scale: [0.9, 1.15, 0.9] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          <motion.div
            initial={{ scale: 0, rotate: -160 }}
            animate={{ scale: [0, 1.25, 1], rotate: 0 }}
            transition={{ duration: 0.75, times: [0, 0.65, 1], ease: 'easeOut', delay: 0.1 }}
            className={`relative w-28 h-28 rounded-full p-[5px] bg-gradient-to-br ${look.ring} shadow-[0_18px_40px_-16px_rgba(0,0,0,0.5)]`}
          >
            <span className="w-full h-full rounded-full bg-white dark:bg-[#151b18] flex items-center justify-center">
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 12, delay: 0.55 }}>
                <Icon className={`w-12 h-12 ${look.fg}`} />
              </motion.span>
            </span>
          </motion.div>
        </div>
        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="m-0 mt-5 text-[12.5px] font-semibold text-[#1f8954]">
          Badge unlocked
        </motion.p>
        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="m-0 mt-1 text-[22px] font-extrabold tracking-[-0.02em] text-gyment-text">
          {badge.title}
        </motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="m-0 mt-1 text-[13.5px] text-gyment-muted">
          {badge.hint}
        </motion.p>
        <motion.button
          type="button"
          onClick={onClose}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          whileTap={{ scale: 0.97 }}
          className="mt-5 w-full h-11 rounded-full bg-[#2fae68] hover:bg-[#1f8954] text-white text-[14px] font-semibold cursor-pointer"
        >
          Keep going
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

/** All badges in a row: earned ones in colour, locked ones grey with progress. */
export function BadgeRow({ badges }: { badges: MemberBadge[] }) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {badges.map((b, i) => {
        const look = LOOK[b.key];
        const Icon = look.icon;
        return (
          <motion.div
            key={b.key}
            initial={{ opacity: 0, scale: 0.85 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ type: 'spring', stiffness: 320, damping: 20, delay: i * 0.08 }}
            className="rounded-[20px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] p-3 text-center"
          >
            <span className={`relative mx-auto w-14 h-14 rounded-full p-[3px] flex ${b.earned ? `bg-gradient-to-br ${look.ring}` : 'bg-gyment-text/10'}`}>
              <span className={`w-full h-full rounded-full flex items-center justify-center ${b.earned ? 'bg-white dark:bg-[#151b18]' : 'bg-gyment-bg'}`}>
                {b.earned ? <Icon className={`w-6 h-6 ${look.fg}`} /> : <Lock className="w-5 h-5 text-gyment-muted" />}
              </span>
            </span>
            <div className={`mt-2 text-[12.5px] font-semibold leading-tight ${b.earned ? 'text-gyment-text' : 'text-gyment-muted'}`}>{b.title}</div>
            {b.earned ? (
              <div className="mt-0.5 text-[11px] text-[#1f8954]">Unlocked</div>
            ) : (
              <div className="mt-1.5 h-1.5 rounded-full bg-gyment-text/[0.08] overflow-hidden">
                <motion.div initial={{ width: 0 }} whileInView={{ width: `${(b.progress / b.target) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.2 }} className="h-full rounded-full bg-[#2fae68]" />
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
