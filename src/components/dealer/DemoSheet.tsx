'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, MonitorPlay, X } from 'lucide-react';
import { dealerApi } from '@/lib/api/dealer/dealer.api';

const RECENT = 'gyment_demo_recent';
type Recent = { gymName: string; ownerName: string; phone: string };
const readRecent = (): Recent[] => {
  try {
    return (JSON.parse(localStorage.getItem(RECENT) || '[]') as Recent[]).slice(0, 3);
  } catch {
    return [];
  }
};
const saveRecent = (r: Recent) => {
  try {
    const list = [r, ...readRecent().filter((x) => x.gymName.toLowerCase() !== r.gymName.toLowerCase())].slice(0, 3);
    localStorage.setItem(RECENT, JSON.stringify(list));
  } catch {
    /* ignore */
  }
};
/** What's happening while the first demo is set up (shown one after another). */
const STEPS = ['Creating the gym', 'Adding members, payments and check-ins', 'Setting up the four logins', 'Opening the demo'];

const field =
  'mt-1 w-full h-12 rounded-2xl bg-gyment-text/[0.04] border border-transparent focus:border-[#2fae68]/50 focus:bg-white dark:focus:bg-white/[0.06] px-4 text-[15px] text-gyment-text outline-none transition-colors';

/**
 * Asks for the client's gym name, then opens the partner's demo gym under that name
 * in a new tab (the visit is saved in Leads).
 */
export function DemoSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [gymName, setGymName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: string | null; message: string } | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setRecent(readRecent()), 0);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 5000);
    return () => clearInterval(t);
  }, [busy]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => nameRef.current?.focus(), 250);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', esc);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', esc);
    };
  }, [open, busy, onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gymName.trim().length < 2) {
      setError({ field: 'gymName', message: 'Enter the gym’s name.' });
      return;
    }
    setError(null);
    setStep(0);
    setBusy(true);
    // open the tab now (inside the tap) so the browser doesn't block it
    const tab = window.open('', '_blank');
    try {
      const d = await dealerApi.demo({ gymName: gymName.trim(), ownerName: ownerName.trim() || undefined, phone: phone.trim() || undefined });
      saveRecent({ gymName: gymName.trim(), ownerName: ownerName.trim(), phone: phone.trim() });
      const url = `/demo#d=${encodeURIComponent(JSON.stringify(d))}`;
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.assign(url);
      }
      onClose();
    } catch (err) {
      tab?.close();
      const ex = err as Error & { field?: string };
      setError({ field: ex.field ?? null, message: ex.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 cursor-default" onClick={() => !busy && onClose()} />
          <motion.form
            onSubmit={submit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="demo-sheet-title"
            className="relative w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-gyment-bg p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.4)]"
            initial={{ y: 40, opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
          >
            <span aria-hidden className="sm:hidden absolute left-1/2 -translate-x-1/2 top-2 w-10 h-1 rounded-full bg-gyment-text/15" />
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 shrink-0 rounded-2xl bg-[#2fae68]/12 text-[#1f8954] flex items-center justify-center"><MonitorPlay className="w-5 h-5" /></span>
              <div className="flex-1">
                <h2 id="demo-sheet-title" className="m-0 text-[18px] font-bold text-gyment-text">Show the demo</h2>
                <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">The demo opens with their gym’s name on it.</p>
              </div>
              <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="w-9 h-9 rounded-full hover:bg-gyment-text/[0.06] flex items-center justify-center text-gyment-muted cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            {recent.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Recent gyms">
                {recent.map((x) => (
                  <button key={x.gymName} type="button" onClick={() => { setGymName(x.gymName); setOwnerName(x.ownerName); setPhone(x.phone); setError(null); }} className="h-8 px-3 rounded-full bg-gyment-text/[0.05] hover:bg-[#2fae68]/10 text-[12.5px] font-medium text-gyment-text cursor-pointer">
                    {x.gymName}
                  </button>
                ))}
              </div>
            )}
            <label className="block mt-4">
              <span className="text-[13px] font-semibold text-gyment-text">Gym name</span>
              <input ref={nameRef} value={gymName} onChange={(e) => setGymName(e.target.value)} maxLength={60} placeholder="e.g. Iron Fitness" className={field} aria-invalid={error?.field === 'gymName'} />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[13px] font-semibold text-gyment-text">Owner’s name <span className="font-normal text-gyment-muted">(optional)</span></span>
                <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} maxLength={60} placeholder="Ramesh" className={field} />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold text-gyment-text">Mobile <span className="font-normal text-gyment-muted">(optional)</span></span>
                <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d+ ]/g, ''))} inputMode="tel" maxLength={14} placeholder="98xxxxxxxx" className={field} aria-invalid={error?.field === 'phone'} />
              </label>
            </div>
            {error && <p role="alert" className="m-0 mt-3 text-[13px] text-red-600">{error.message}</p>}

            <button type="submit" disabled={busy} className="mt-5 w-full h-12 rounded-2xl bg-[#2fae68] hover:bg-[#1f8954] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-80 transition-colors">
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Getting the demo ready…</> : 'Open the demo'}
            </button>
            <p className="m-0 mt-2.5 text-center text-[12px] text-gyment-muted">
              {busy ? 'The very first demo takes up to 30 seconds.' : 'We save this visit in your Leads so you can follow up.'}
            </p>
            {busy && (
              <ol className="m-0 mt-3 p-0 list-none space-y-1.5" aria-live="polite">
                {STEPS.map((label, i) => (
                  <li key={label} className={`flex items-center gap-2 text-[12.5px] transition-colors ${i < step ? 'text-[#1f8954]' : i === step ? 'text-gyment-text font-medium' : 'text-gyment-muted/60'}`}>
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center ${i < step ? 'bg-[#2fae68] text-white' : 'border border-current'}`}>
                      {i < step ? <Check className="w-2.5 h-2.5" strokeWidth={3.5} /> : i === step ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : null}
                    </span>
                    {label}
                  </li>
                ))}
              </ol>
            )}
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
