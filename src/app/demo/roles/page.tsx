'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Dumbbell, LayoutDashboard, Loader2, MonitorPlay, RotateCcw, ScanLine, Smartphone, X } from 'lucide-react';
import { applyDemoSession, closeDemo, demoApi, demoPass } from '@/lib/demo/client';
import type { DemoInfo, DemoRole } from '@/types/demo';

const ROLES: { role: DemoRole; title: string; shows: string; icon: typeof LayoutDashboard; tint: string }[] = [
  { role: 'GYM_ADMIN', title: 'Owner', shows: 'Dashboard, money, members and reports', icon: LayoutDashboard, tint: 'bg-[#2fae68]/12 text-[#1f8954]' },
  { role: 'FRONT_DESK', title: 'Front desk', shows: 'Check-ins, new members, collecting fees', icon: ScanLine, tint: 'bg-sky-500/12 text-sky-700' },
  { role: 'TRAINER', title: 'Trainer', shows: 'Their members and workout plans', icon: Dumbbell, tint: 'bg-amber-500/14 text-amber-700' },
  { role: 'MEMBER', title: 'Member app', shows: 'QR check-in, streak, workouts, progress', icon: Smartphone, tint: 'bg-violet-500/12 text-violet-700' },
];

/** Demo only: open the demo gym as any of its four logins, reset the sample data, or end the demo. */
export default function DemoRolesPage() {
  const [info, setInfo] = useState<DemoInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<DemoRole | 'reset' | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!demoPass.get()) {
      setError('This demo has ended. Open it again from the partner app.');
      return;
    }
    try {
      setInfo(await demoApi.info());
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const open = async (role: DemoRole) => {
    setBusy(role);
    setNote(null);
    try {
      window.location.assign(applyDemoSession(await demoApi.switchTo(role)));
    } catch (e) {
      setNote((e as Error).message);
      setBusy(null);
    }
  };
  const reset = async () => {
    if (!window.confirm('Remove everything added during demos and bring back the sample data?')) return;
    setBusy('reset');
    setNote(null);
    try {
      await demoApi.reset();
      setNote('Done — the sample data is back.');
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const close = () => {
    closeDemo();
    window.close();
    window.location.replace('/');
  };

  return (
    <main className="relative min-h-dvh bg-gyment-bg text-gyment-text">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(70%_100%_at_50%_0%,rgba(47,174,104,0.18),transparent)]" />
      <div className="relative mx-auto max-w-xl px-5 pt-10 pb-12">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2fae68]/12 text-[#1f8954] px-3 h-7 text-[12px] font-semibold"><MonitorPlay className="w-3.5 h-3.5" /> Demo</span>
          <button type="button" onClick={close} className="h-8 px-3 rounded-full text-[12.5px] font-semibold text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05] inline-flex items-center gap-1 cursor-pointer"><X className="w-3.5 h-3.5" /> Close demo</button>
        </div>

        {error ? (
          <div className="mt-16 text-center">
            <p className="m-0 text-[17px] font-semibold">{error}</p>
            <button type="button" onClick={() => window.location.replace('/dealer')} className="mt-4 h-11 px-5 rounded-full bg-[#2fae68] hover:bg-[#1f8954] text-white text-[14px] font-semibold cursor-pointer">Go to the partner app</button>
          </div>
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mt-6">
              {info ? <h1 className="m-0 text-[28px] leading-tight font-extrabold tracking-[-0.03em]">{info.gymName}</h1> : <span className="g-bone block h-8 w-56 !rounded-lg" />}
              <p className="m-0 mt-1.5 text-[14px] text-gyment-muted">Open the app the way each person in the gym sees it.</p>
            </motion.div>

            <ul className="m-0 mt-6 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ROLES.map((r, i) => {
                const Icon = r.icon;
                return (
                  <motion.li key={r.role} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i + 0.1, duration: 0.3 }}>
                    <button
                      type="button"
                      onClick={() => open(r.role)}
                      disabled={!info || busy !== null}
                      className="group w-full h-full text-left flex items-center gap-3 rounded-[20px] bg-white dark:bg-white/[0.04] border border-gyment-text/[0.07] hover:border-[#2fae68]/40 p-4 shadow-[0_10px_28px_-22px_rgba(15,40,25,0.6)] cursor-pointer disabled:cursor-default disabled:opacity-70 transition-colors"
                    >
                      <span className={`w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center ${r.tint}`}>
                        {busy === r.role ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon className="w-5 h-5" />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[15px] font-semibold">{r.title}</span>
                        <span className="block text-[12.5px] text-gyment-muted truncate">{info?.people[r.role] ? `as ${info.people[r.role]}` : r.shows}</span>
                        <span className="hidden sm:block mt-0.5 text-[12px] text-gyment-muted/90 leading-snug">{r.shows}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-gyment-muted group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </motion.li>
                );
              })}
            </ul>

            <div className="mt-6 rounded-[20px] bg-white/70 dark:bg-white/[0.03] border border-gyment-text/[0.06] p-4 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="m-0 text-[13.5px] font-semibold">Try anything</p>
                <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">Changes stay in this demo. Reset brings back the sample data — it also happens every night.</p>
              </div>
              <button type="button" onClick={reset} disabled={!info || busy !== null} className="shrink-0 h-10 px-4 rounded-full border border-gyment-text/[0.12] text-[13px] font-semibold inline-flex items-center gap-1.5 hover:border-[#2fae68]/50 cursor-pointer disabled:opacity-60">
                {busy === 'reset' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />} Reset demo
              </button>
            </div>
            {note && <p role="status" className="m-0 mt-3 text-center text-[13px] text-gyment-muted">{note}</p>}
          </>
        )}
      </div>
    </main>
  );
}
