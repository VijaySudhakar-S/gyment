'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const IMAGES = ['/dashboard-checkin-bg.avif', '/dashboard-men-bg.avif', '/dashboard-women-bg.avif'];
const HOLD_MS = 6000;

/** Looping photo backdrop for the dashboard "Today" card: slow zoom while shown, soft blur-crossfade between photos. */
export default function HeroBackdrop({ fadeOnPhone = true }: { fadeOnPhone?: boolean } = {}) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    IMAGES.forEach((src) => { const img = new Image(); img.src = src; });
    const t = setInterval(() => setI((n) => (n + 1) % IMAGES.length), HOLD_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${fadeOnPhone ? "opacity-40 sm:opacity-100" : ""}`}>
      <AnimatePresence initial={false}>
        <motion.div
          key={IMAGES[i]}
          className="absolute inset-0 bg-cover bg-position-[right_center]"
          style={{ backgroundImage: `url('${IMAGES[i]}')` }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.07, filter: 'blur(10px)' }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.04, filter: 'blur(6px)' }}
          transition={{
            opacity: { duration: 1.2, ease: 'easeInOut' },
            filter: { duration: 1.2, ease: 'easeOut' },
            scale: { duration: HOLD_MS / 1000 + 1.2, ease: 'linear' },
          }}
        />
      </AnimatePresence>  
    </div>
  );
}
