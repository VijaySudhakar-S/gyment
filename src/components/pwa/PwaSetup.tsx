'use client';

import { useEffect } from 'react';

/** Registers the service worker (production only) so the app can be installed. */
export function PwaSetup() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production' && !localStorage.getItem('gyment_sw_dev')) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  }, []);
  return null;
}
