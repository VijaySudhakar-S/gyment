'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { useInstallApp } from '@/hooks/useInstallApp';

const KEY = 'gyment_install_dismissed';
const noop = () => () => {};

/** A small card on phones/tablets: "Install GYMENT on this device". Hidden once installed or dismissed (for 14 days). */
export function InstallAppCard() {
  const { installed, canPrompt, isIos, install } = useInstallApp();
  const dismissedAt = useSyncExternalStore(noop, () => Number(localStorage.getItem(KEY) || 0), () => Date.now());
  const [hidden, setHidden] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  const recentlyDismissed = Date.now() - dismissedAt < 14 * 86_400_000;
  const show = !hidden && !installed && !recentlyDismissed && (canPrompt || isIos);

  const dismiss = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch {}
    setHidden(true);
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="g-card p-4 flex items-start gap-3 relative overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="w-12 h-12 rounded-xl shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-[14.5px] font-semibold text-gyment-text">Install GYMENT on this device</div>
            {!iosHelp ? (
              <div className="text-[12.5px] text-gyment-muted">Open it from your home screen like an app — full screen, faster, no Play Store.</div>
            ) : (
              <ol className="m-0 mt-1 pl-4 text-[12.5px] text-gyment-text space-y-0.5">
                <li>Tap <Share className="inline w-3.5 h-3.5 -mt-0.5" /> <b>Share</b> at the bottom of Safari</li>
                <li>Choose <SquarePlus className="inline w-3.5 h-3.5 -mt-0.5" /> <b>Add to Home Screen</b></li>
                <li>Tap <b>Add</b></li>
              </ol>
            )}
            <div className="mt-2.5 flex gap-2">
              {canPrompt ? (
                <button type="button" onClick={install} className="h-9 px-4 rounded-xl bg-[#1f8954] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"><Download className="w-4 h-4" /> Install app</button>
              ) : (
                !iosHelp && <button type="button" onClick={() => setIosHelp(true)} className="h-9 px-4 rounded-xl bg-[#1f8954] text-white text-[13px] font-semibold cursor-pointer">Show me how</button>
              )}
              <button type="button" onClick={dismiss} className="h-9 px-3 rounded-xl text-[13px] font-medium text-gyment-muted cursor-pointer">Not now</button>
            </div>
          </div>
          <button type="button" onClick={dismiss} aria-label="Close" className="w-8 h-8 -mr-1 -mt-1 rounded-full flex items-center justify-center text-gyment-muted hover:bg-gyment-text/[0.05] cursor-pointer"><X className="w-4 h-4" /></button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
