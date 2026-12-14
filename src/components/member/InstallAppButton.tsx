'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { useInstallApp } from '@/hooks/useInstallApp';
import { demoPass } from '@/lib/demo/client';

const GUIDE_KEY_DEFAULT = 'gyment_member_install_guide';

/** Top-bar "Install app" button + a one-per-visit spotlight guide pointing at it. */
export function InstallAppButton({ hint = 'Tap this button to add your gym to the home screen. It opens faster and works like a normal app.', guideKey = GUIDE_KEY_DEFAULT }: { hint?: string; guideKey?: string } = {}) {
  const GUIDE_KEY = guideKey;
  const { installed, canPrompt, isIos, install } = useInstallApp();
  const available = !installed && (canPrompt || isIos);
  const [guide, setGuide] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);

  // Show the guide once each time the app is opened (per browser session), until installed
  useEffect(() => {
    if (!available) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(GUIDE_KEY) === '1';
    } catch {
      /* ignore */
    }
    // not while a partner is showing the demo
    if (seen || demoPass.gymId()) return;
    const t = setTimeout(() => setGuide(true), 1200);
    return () => clearTimeout(t);
  }, [available]);

  const closeGuide = () => {
    setGuide(false);
    try {
      sessionStorage.setItem(GUIDE_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  const onInstall = async () => {
    closeGuide();
    if (canPrompt) await install();
    else if (isIos) setIosHelp(true);
  };

  if (!available) return null;

  return (
    <>
      <div className={`relative ${guide ? 'z-[61]' : ''}`}>
        {guide && (
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full ring-2 ring-[#2fae68]"
            animate={{ scale: [1, 1.55], opacity: [0.9, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          />
        )}
        <motion.button
          type="button"
          onClick={() => void onInstall()}
          whileTap={{ scale: 0.9 }}
          aria-label="Install app"
          className={`relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${guide ? 'bg-[#2fae68] text-white shadow-[0_0_0_6px_rgba(47,174,104,0.25)]' : 'text-gyment-text bg-gyment-text/[0.05] hover:bg-gyment-text/[0.09]'}`}
        >
          <motion.span animate={{ y: [0, 2.5, 0] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.4, ease: 'easeInOut' }} className="flex">
            <Download className="w-[18px] h-[18px]" />
          </motion.span>
        </motion.button>

        <AnimatePresence>
          {guide && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="absolute right-[-44px] top-[calc(100%+14px)] w-[min(18rem,calc(100vw-2rem))] rounded-2xl bg-white dark:bg-[#151b18] text-gyment-text p-4 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.45)] origin-top-right"
            >
              <span aria-hidden className="absolute -top-1.5 right-[58px] w-3 h-3 rotate-45 bg-white dark:bg-[#151b18]" />
              <div className="flex items-start justify-between gap-2">
                <p className="m-0 text-[15px] font-semibold">Install the app</p>
                <button type="button" onClick={closeGuide} aria-label="Close" className="-mt-1 -mr-1 w-7 h-7 rounded-full flex items-center justify-center text-gyment-muted hover:bg-gyment-text/[0.06] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="m-0 mt-1 text-[13px] leading-snug text-gyment-muted">{hint}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={closeGuide} className="flex-1 h-9 rounded-full text-[13px] font-semibold text-gyment-muted bg-gyment-text/[0.05] cursor-pointer">Later</button>
                <button type="button" onClick={() => void onInstall()} className="flex-1 h-9 rounded-full text-[13px] font-semibold text-white bg-[#2fae68] hover:bg-[#1f8954] cursor-pointer">Install now</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Dimmed backdrop behind the spotlighted button */}
      <AnimatePresence>
        {guide && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeGuide} className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px]" />
        )}
      </AnimatePresence>

      {/* iPhone: Safari has no install prompt, so show the two steps */}
      <AnimatePresence>
        {iosHelp && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIosHelp(false)} className="fixed inset-0 z-[70] bg-black/55 flex items-end justify-center p-4">
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#151b18] text-gyment-text p-5 mb-[env(safe-area-inset-bottom,0px)]"
            >
              <p className="m-0 text-[16px] font-semibold">Add to Home Screen</p>
              <ol className="m-0 mt-3 p-0 list-none space-y-3 text-[13.5px]">
                <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-[#2fae68]/10 text-[#2fae68] flex items-center justify-center"><Share className="w-[18px] h-[18px]" /></span>Tap the Share button in Safari</li>
                <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-[#2fae68]/10 text-[#2fae68] flex items-center justify-center"><PlusSquare className="w-[18px] h-[18px]" /></span>Choose “Add to Home Screen”</li>
              </ol>
              <button type="button" onClick={() => setIosHelp(false)} className="mt-5 w-full h-11 rounded-full bg-[#2fae68] text-white text-[14px] font-semibold cursor-pointer">Got it</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
