'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/api/axiosClient';
import { tokenStorage } from '@/lib/auth/tokenStorage';

const KEY = 'gyment_desk_locked';
const EVT = 'gyment:desk-lock';

/** Lock the screen (front desk on a shared tablet). Stays locked after a refresh. */
export function lockDesk() {
  try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
  window.dispatchEvent(new Event(EVT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener('storage', cb); };
};
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/** Full-screen lock: only the signed-in person's password opens it again. */
export function DeskLock() {
  const router = useRouter();
  // a demo has no password to unlock with, so it never locks
  const locked = useSyncExternalStore(subscribe, () => read() && !tokenStorage.getUser<{ demo?: boolean }>()?.demo, () => false);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = useSyncExternalStore(() => () => {}, () => tokenStorage.getUser<{ name?: string }>()?.name ?? '', () => '');

  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [locked]);

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pw) return;
    setBusy(true);
    setErr(null);
    try {
      await apiClient.post('/api/v1/gymadmin/unlock', { password: pw });
      try { localStorage.removeItem(KEY); } catch { /* ignore */ }
      setPw('');
      window.dispatchEvent(new Event(EVT));
    } catch (x) {
      setErr((x as Error).message || 'That password is wrong.');
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    tokenStorage.clearSession();
    router.replace('/login');
  };

  return (
    <AnimatePresence>
      {locked && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center p-5 bg-[#06291a]/60 backdrop-blur-xl" role="dialog" aria-modal aria-label="Screen locked">
          <motion.form onSubmit={unlock} initial={{ y: 16, scale: 0.97 }} animate={{ y: 0, scale: 1 }} className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#11201a] p-6 text-center shadow-2xl">
            <span className="mx-auto w-14 h-14 rounded-2xl app-sidebar-surface text-white flex items-center justify-center"><Lock className="w-6 h-6" /></span>
            <h2 className="m-0 mt-4 text-[19px] font-semibold text-gyment-text">Screen locked</h2>
            <p className="m-0 mt-1 text-[13.5px] text-gyment-muted">{name ? `${name}, enter your password to continue.` : 'Enter your password to continue.'}</p>
            <input
              type="password"
              autoFocus
              autoComplete="current-password"
              value={pw}
              onChange={(e) => { setPw(e.target.value); setErr(null); }}
              placeholder="Password"
              className={`mt-5 w-full h-12 px-4 rounded-2xl border bg-gyment-bg dark:bg-white/[0.04] text-[15px] text-gyment-text outline-none focus:border-primary ${err ? 'border-red-400' : 'border-gyment-text/10'}`}
            />
            {err && <p className="m-0 mt-2 text-[12.5px] text-red-600 text-left">{err}</p>}
            <button type="submit" disabled={busy || !pw} className="mt-4 w-full h-12 rounded-2xl bg-primary hover:bg-primary-dark text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Unlock
            </button>
            <button type="button" onClick={logout} className="mt-3 text-[13px] font-medium text-gyment-muted hover:text-gyment-text cursor-pointer">Not {name.split(' ')[0] || 'you'}? Log out</button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
