'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let saved: BIPEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    saved = e as BIPEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    saved = null;
    try { localStorage.setItem('gyment_installed', '1'); } catch {}
    listeners.forEach((l) => l());
  });
}

const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Install-as-app state: Android/desktop Chrome get a real prompt; iPhone gets instructions. */
export function useInstallApp() {
  // the prompt event can arrive before hydration, so the first render must match the server (no prompt)
  const canPrompt = useSyncExternalStore(subscribe, () => saved !== null, () => false);
  const [env, setEnv] = useState({ standalone: false, ios: false });
  useEffect(() => {
    const t = setTimeout(() =>
      setEnv({
        standalone: window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
        ios: /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent),
      }),
    0);
    return () => clearTimeout(t);
  }, []);
  const install = async () => {
    if (!saved) return false;
    await saved.prompt();
    const r = await saved.userChoice;
    saved = null;
    notify();
    return r.outcome === 'accepted';
  };
  return { installed: env.standalone, canPrompt, isIos: env.ios && !env.standalone, install };
}
