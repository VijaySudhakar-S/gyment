'use client';

import React, { useEffect, useState } from 'react';
import { animate } from 'framer-motion';
import { fmtMoney } from '@/lib/formatters';

/** Number that counts up from 0 (or from its last value) when it appears or changes. */
export function CountUp({ to, money, duration = 0.9 }: { to: number; money?: boolean; duration?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const c = animate(v, to, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: setV });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  const n = Math.round(v);
  return <>{money ? fmtMoney(n) : n.toLocaleString('en-IN')}</>;
}
