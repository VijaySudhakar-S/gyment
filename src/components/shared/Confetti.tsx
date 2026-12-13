'use client';

import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Party-popper confetti: two poppers fire from the bottom corners, papers fly up in an arc,
 * then flutter down (paper flips on its axis while falling). Fires once.
 */
const CONFETTI_COLORS = ['#2fae68', '#1f8954', '#86efac', '#bef264', '#facc15', '#fb7185', '#38bdf8', '#a78bfa'];
export function Confetti() {
  const reduce = useReducedMotion();
  const pieces = useMemo(() => {
    const rnd = (i: number, n: number) => (Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
    const r = (i: number, n: number) => Math.abs(rnd(i, n));
    return Array.from({ length: 140 }, (_, i) => {
      const left = i % 2 === 0;
      // launch angle 50°–80° up, towards the middle
      const angle = ((50 + r(i, 1) * 30) * Math.PI) / 180;
      const power = 55 + r(i, 2) * 45; // vh-ish
      const vx = Math.cos(angle) * power * (left ? 1 : -1);
      const peakY = -Math.sin(angle) * power;
      const drift = (r(i, 3) - 0.5) * 25;
      const kind = r(i, 4);
      return {
        id: i,
        left,
        // arc: launch → peak → fall well past the bottom
        xs: ['0vw', `${vx * 0.55}vw`, `${vx * 0.9 + drift}vw`, `${vx + drift * 1.6}vw`],
        ys: ['0vh', `${peakY}vh`, `${peakY * 0.55}vh`, '15vh'],
        w: kind > 0.7 ? 4 : 7 + r(i, 5) * 5,
        h: kind > 0.7 ? 14 + r(i, 6) * 10 : 9 + r(i, 6) * 6, // some long ribbons
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        spin: (r(i, 7) - 0.5) * 1080,
        flips: 3 + Math.round(r(i, 8) * 5),
        delay: (i % 3) * 0.04 + r(i, 9) * 0.12,
        dur: 2.6 + r(i, 10) * 1.6,
      };
    });
  }, []);
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden [perspective:600px]">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className={`absolute bottom-[-2vh] ${p.left ? 'left-[4vw]' : 'right-[4vw]'}`}
          style={{ width: p.w, height: p.h, background: p.color, borderRadius: 2 }}
          initial={{ x: 0, y: 0, opacity: 0, rotate: 0, rotateX: 0 }}
          animate={{ x: p.xs, y: p.ys, rotate: p.spin, rotateX: p.flips * 360, opacity: [0, 1, 1, 0] }}
          transition={{
            duration: p.dur,
            delay: 0.15 + p.delay,
            times: [0, 0.22, 0.55, 1],
            ease: ['easeOut', 'easeIn', 'linear'],
            rotate: { duration: p.dur, delay: 0.15 + p.delay, ease: 'linear' },
            rotateX: { duration: p.dur, delay: 0.15 + p.delay, ease: 'linear' },
            opacity: { duration: p.dur, delay: 0.15 + p.delay, times: [0, 0.04, 0.8, 1] },
          }}
        />
      ))}
    </div>
  );
}
