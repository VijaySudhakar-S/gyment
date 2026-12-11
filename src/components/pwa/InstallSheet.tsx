'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share, SquarePlus, X, Zap, WifiOff, Smartphone } from 'lucide-react';
import { useInstallApp } from '@/hooks/useInstallApp';

const KEY = 'gyment_install_snooze';
const SNOOZE_DAYS = 3;
/** Set by every login page; the sheet shows once right after a login, then clears it. */
export const JUST_LOGGED_IN = 'gyment_just_logged_in';
export const markJustLoggedIn = () => {
  try { sessionStorage.setItem(JUST_LOGGED_IN, '1'); } catch {}
};

/**
 * "Install the app" sheet, shown once right after login (any role) — real prompt on Android/Chrome, steps on iPhone.
 * "Maybe later" snoozes it for a few days. Never shows once installed.
 */
export function InstallSheet({ title = 'Get the GYMENT app', body = 'Add GYMENT to your home screen and open it like any other app.' }: { title?: string; body?: string }) {
  const { installed, canPrompt, isIos, install } = useInstallApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let fresh = false;
    try { fresh = sessionStorage.getItem(JUST_LOGGED_IN) === '1'; } catch {}
    if (!fresh || installed || (!canPrompt && !isIos)) return;
    let snoozed = false;
    try { snoozed = Date.now() - Number(localStorage.getItem(KEY) || 0) < SNOOZE_DAYS * 86_400_000; } catch {}
    try { sessionStorage.removeItem(JUST_LOGGED_IN); } catch {}
    if (snoozed) return;
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, [installed, canPrompt, isIos]);

  const later = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch {}
    setOpen(false);
  };
  const go = async () => {
    setBusy(true);
    try {
      const ok = await install();
      if (ok) setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label="Close" onClick={later} className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-[2px] cursor-default" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="relative w-full sm:max-w-sm bg-[var(--card-bg)] rounded-t-[28px] sm:rounded-[28px] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-2xl"
          >
            <span className="sm:hidden absolute top-2.5 left-1/2 -translate-x-1/2 w-10 h-1.5 rounded-full bg-gyment-text/15" />
            <button type="button" onClick={later} aria-label="Not now" className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-gyment-muted hover:bg-gyment-text/[0.05] cursor-pointer">
              <X className="w-4.5 h-4.5" />
            </button>
            <motion.img initial={{ scale: 0.8, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }} src="/icons/icon-192.png" alt="" className="w-16 h-16 rounded-[20px] shadow-lg" />
            <h2 className="m-0 mt-4 text-[20px] font-bold tracking-[-0.02em] text-gyment-text">{title}</h2>
            <p className="m-0 mt-1 text-[14px] text-gyment-muted">{body}</p>
            <ul className="m-0 mt-4 p-0 list-none space-y-2.5">
              {[
                { icon: Zap, text: 'Opens instantly, full screen' },
                { icon: Smartphone, text: 'No Play Store or App Store needed' },
                { icon: WifiOff, text: 'Works on slow Wi-Fi' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-[14px] text-gyment-text">
                  <span className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Icon className="w-4 h-4" /></span>
                  {text}
                </li>
              ))}
            </ul>
            {canPrompt ? (
              <button type="button" onClick={go} disabled={busy} className="mt-6 w-full h-12 rounded-full bg-primary hover:bg-primary-dark text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60">
                <Download className="w-4.5 h-4.5" /> {busy ? 'Opening…' : 'Install app'}
              </button>
            ) : (
              <ol className="m-0 mt-5 p-4 rounded-2xl bg-gyment-text/[0.04] list-decimal pl-8 space-y-1.5 text-[13.5px] text-gyment-text">
                <li>Tap <Share className="inline w-4 h-4 -mt-0.5" /> <b>Share</b> in Safari</li>
                <li>Choose <SquarePlus className="inline w-4 h-4 -mt-0.5" /> <b>Add to Home Screen</b></li>
                <li>Tap <b>Add</b></li>
              </ol>
            )}
            <button type="button" onClick={later} className="mt-2 w-full h-11 rounded-full text-[14px] font-semibold text-gyment-muted cursor-pointer">Maybe later</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
