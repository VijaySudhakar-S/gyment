'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Loader2, X } from 'lucide-react';
import { memberAppApi } from '@/lib/api/member/memberApp.api';
import { demoPass } from '@/lib/demo/client';

const noop = () => () => {};

type Scanner = { isScanning?: boolean; stop: () => Promise<void>; clear: () => void | Promise<void> };

/**
 * Full-screen camera to scan the gym's entrance QR. The QR is checked on the server
 * (signed for this gym), so a photo of another gym's poster won't work.
 */
export function ScanCheckIn({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const scanner = useRef<Scanner | null>(null);
  const busy = useRef(false);
  const [state, setState] = useState<'starting' | 'scanning' | 'checking' | 'error'>('starting');
  const [error, setError] = useState<string | null>(null);
  const isDemo = useSyncExternalStore(noop, () => Boolean(demoPass.gymId()), () => false);

  const stop = useCallback(async () => {
    const s = scanner.current;
    scanner.current = null;
    try {
      if (s?.isScanning) await s.stop();
      await s?.clear();
    } catch {
      /* already stopped */
    }
  }, []);

  const onCode = useCallback(
    async (text: string) => {
      if (busy.current) return;
      busy.current = true;
      setState('checking');
      navigator.vibrate?.(120);
      await stop();
      try {
        await memberAppApi.checkIn(text);
        onDone();
      } catch (e) {
        setError((e as Error).message);
        setState('error');
      } finally {
        busy.current = false;
      }
    },
    [stop, onDone],
  );

  const start = useCallback(async () => {
    setError(null);
    setState('starting');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      await stop();
      const s = new Html5Qrcode('member-qr-reader') as unknown as Scanner & { start: (...a: unknown[]) => Promise<void> };
      scanner.current = s;
      await s.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, (t: string) => void onCode(t), () => {});
      setState('scanning');
    } catch (e) {
      const err = e as { name?: string };
      setError(err?.name === 'NotAllowedError' || String(e).includes('Permission') ? 'Allow camera access in your browser settings to scan the QR.' : err?.name === 'NotFoundError' ? 'No camera found on this phone.' : 'Couldn’t open the camera. Try again.');
      setState('error');
    }
  }, [stop, onCode]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(start, 150);
    return () => {
      clearTimeout(t);
      void stop();
    };
  }, [open, start, stop]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] bg-black flex flex-col" role="dialog" aria-modal aria-label="Scan the gym QR">
          <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-5 pt-[calc(1.1rem+env(safe-area-inset-top,0px))] pb-10 text-white bg-gradient-to-b from-black/70 via-black/30 to-transparent">
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <div className="text-[18px] font-bold tracking-[-0.01em] [text-shadow:0_1px_8px_rgba(0,0,0,0.4)]">Scan to check in</div>
              <div className="mt-0.5 text-[13px] text-white/80">Point at the QR code at your gym’s entrance</div>
            </motion.div>
            <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 shrink-0 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md ring-1 ring-white/20 flex items-center justify-center cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden">
            {/* the library adds its own white frame + shading and sizes the video itself: hide that, fill the screen */}
            <div
              id="member-qr-reader"
              className="!absolute !inset-0 !w-full !h-full !p-0 !border-0 [&>div]:!absolute [&>div]:!inset-0 [&>div]:!w-full [&>div]:!h-full [&_#qr-shaded-region]:!hidden [&_canvas]:!hidden [&_img]:!hidden [&_video]:!absolute [&_video]:!inset-0 [&_video]:!w-full [&_video]:!h-full [&_video]:!object-cover"
            />
            {/* viewfinder with a moving scan line */}
            <div className="relative w-64 h-64 pointer-events-none rounded-[28px] shadow-[0_0_0_200vmax_rgba(0,0,0,0.55)]">
              {['top-0 left-0 border-t-4 border-l-4 rounded-tl-3xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-3xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-3xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-3xl'].map((c) => (
                <span key={c} className={`absolute w-12 h-12 border-[#2fae68] ${c}`} />
              ))}
              {state === 'scanning' && (
                <motion.span className="absolute inset-x-4 h-0.5 rounded-full bg-[#6ee7a0] shadow-[0_0_16px_4px_rgba(110,231,160,0.6)]" animate={{ top: ['8%', '92%', '8%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
              )}
            </div>
            {state === 'scanning' && (
              <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="relative m-0 mt-6 px-4 h-9 rounded-full bg-white/15 ring-1 ring-white/20 backdrop-blur-md text-white text-[13px] font-medium inline-flex items-center">
                Keep the QR inside the frame
              </motion.p>
            )}
            {(state === 'starting' || state === 'checking') && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 text-white">
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-[14px]">{state === 'checking' ? 'Checking you in…' : 'Opening camera…'}</span>
              </div>
            )}
            {isDemo && state !== 'checking' && (
              <button type="button" onClick={() => void onCode('demo')} className="absolute z-30 left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+28px)] h-11 px-5 rounded-full bg-white text-[#1f8954] text-[14px] font-semibold shadow-lg cursor-pointer">
                Demo: check in without scanning
              </button>
            )}
            {state === 'error' && (
              <div className="absolute inset-x-6 bottom-24 rounded-3xl bg-white dark:bg-[#11201a] p-5 text-center">
                <p className="m-0 text-[14.5px] font-semibold text-gyment-text">{error}</p>
                <button type="button" onClick={start} className="mt-4 h-11 px-5 rounded-full bg-primary text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer">
                  <Camera className="w-4 h-4" /> Try again
                </button>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
