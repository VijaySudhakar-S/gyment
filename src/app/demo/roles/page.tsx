'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, ChevronRight, Dumbbell, LayoutDashboard, Loader2, MonitorPlay, RotateCcw, ScanLine, Share2, Smartphone, X } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { applyDemoSession, closeDemo, currentDemoRole, demoApi, demoPass, trialUrl } from '@/lib/demo/client';
import type { DemoInfo, DemoRole } from '@/types/demo';

const ROLES: { role: DemoRole; title: string; shows: string; icon: typeof LayoutDashboard; tint: string }[] = [
  { role: 'GYM_ADMIN', title: 'Owner', shows: 'Dashboard, money, members and reports', icon: LayoutDashboard, tint: 'bg-[#2fae68]/12 text-[#1f8954]' },
  { role: 'FRONT_DESK', title: 'Front desk', shows: 'Check-ins, new members, collecting fees', icon: ScanLine, tint: 'bg-sky-500/12 text-sky-700' },
  { role: 'TRAINER', title: 'Trainer', shows: 'Their members and workout plans', icon: Dumbbell, tint: 'bg-amber-500/14 text-amber-700' },
  { role: 'MEMBER', title: 'Member app', shows: 'Check-in, streak, workouts, progress', icon: Smartphone, tint: 'bg-violet-500/12 text-violet-700' },
];
const noop = () => () => {};

/** Demo only: open the demo gym as any of its four logins, start the free trial, share, reset or end the demo. */
export default function DemoRolesPage() {
  const [info, setInfo] = useState<DemoInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<DemoRole | 'reset' | 'share' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const current = useSyncExternalStore(noop, currentDemoRole, () => null);

  const load = useCallback(async () => {
    if (!demoPass.get()) {
      setError('This demo has ended.');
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
  const share = async () => {
    if (!info) return;
    setBusy('share');
    setNote(null);
    // open WhatsApp inside the tap so the browser doesn't block it
    const tab = window.open('', '_blank');
    try {
      const { url, hours } = await demoApi.share();
      const text = `Here's ${info.gymName} on Gyment — have a look around (open on your phone, works for ${hours} hours): ${url}`;
      const wa = `https://wa.me/${info.trial.phone ? `91${info.trial.phone.slice(-10)}` : ''}?text=${encodeURIComponent(text)}`;
      if (tab) {
        tab.opener = null;
        tab.location.href = wa;
      } else window.location.assign(wa);
    } catch (e) {
      tab?.close();
      setNote((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const startTrial = () => {
    if (!info) return;
    const url = trialUrl(info);
    closeDemo();
    window.location.assign(url);
  };
  const close = () => {
    closeDemo();
    window.close();
    window.location.replace(info?.scope === 'view' ? '/' : '/dealer');
  };

  const partner = info?.scope === 'full';

  return (
    <main className="relative min-h-dvh bg-gyment-bg text-gyment-text">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(70%_100%_at_50%_0%,rgba(47,174,104,0.18),transparent)]" />
      <div className="relative mx-auto max-w-xl px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-12">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2fae68]/12 text-[#1f8954] px-3 h-7 text-[12px] font-semibold"><MonitorPlay className="w-3.5 h-3.5" /> Demo</span>
          <button type="button" onClick={close} className="h-8 px-3 rounded-full text-[12.5px] font-semibold text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05] inline-flex items-center gap-1 cursor-pointer"><X className="w-3.5 h-3.5" /> Close demo</button>
        </div>

        {error ? (
          <div className="mt-16 text-center">
            <p className="m-0 text-[17px] font-semibold">{error}</p>
            <p className="m-0 mt-1.5 text-[13.5px] text-gyment-muted">Partners: open it again from the partner app. Gym owners: ask your partner for a new link.</p>
            <button type="button" onClick={() => window.location.replace('/dealer')} className="mt-5 h-11 px-5 rounded-full bg-[#2fae68] hover:bg-[#1f8954] text-white text-[14px] font-semibold cursor-pointer">Go to the partner app</button>
          </div>
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mt-6">
              {info ? <h1 className="m-0 text-[28px] leading-tight font-extrabold tracking-[-0.03em]">{info.gymName}</h1> : <span className="g-bone block h-8 w-56 !rounded-lg" />}
              <p className="m-0 mt-1.5 text-[14px] text-gyment-muted">See the app the way each person in the gym sees it.</p>
            </motion.div>

            <ul className="m-0 mt-6 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ROLES.map((r, i) => {
                const Icon = r.icon;
                const here = current === r.role;
                return (
                  <motion.li key={r.role} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i + 0.1, duration: 0.3 }}>
                    <button
                      type="button"
                      onClick={() => open(r.role)}
                      disabled={!info || busy !== null}
                      aria-current={here ? 'true' : undefined}
                      className={`group w-full h-full text-left flex items-center gap-3 rounded-[20px] bg-white dark:bg-white/[0.04] border p-4 shadow-[0_10px_28px_-22px_rgba(15,40,25,0.6)] cursor-pointer disabled:cursor-default disabled:opacity-70 transition-colors ${here ? 'border-[#2fae68] ring-2 ring-[#2fae68]/20' : 'border-gyment-text/[0.07] hover:border-[#2fae68]/40'}`}
                    >
                      <span className={`w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center ${r.tint}`}>
                        {busy === r.role ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon className="w-5 h-5" />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-1.5 text-[15px] font-semibold">
                          {r.title}
                          {here && <span className="inline-flex items-center gap-0.5 rounded-full bg-[#2fae68]/12 text-[#1f8954] px-1.5 h-5 text-[10.5px] font-semibold"><Check className="w-3 h-3" /> Open now</span>}
                        </span>
                        <span className="block text-[12.5px] text-gyment-muted truncate">{info?.people[r.role] ? `as ${info.people[r.role]}` : r.shows}</span>
                        <span className="hidden sm:block mt-0.5 text-[12px] text-gyment-muted/90 leading-snug">{r.shows}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-gyment-muted group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </motion.li>
                );
              })}
            </ul>

            {/* the point of the demo: start for real */}
            {info && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.3 }} className="mt-5 relative overflow-hidden rounded-[22px] app-sidebar-surface text-white p-5">
                <span aria-hidden className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/10 blur-2xl" />
                <p className="relative m-0 text-[17px] font-bold">Like what you see?</p>
                <p className="relative m-0 mt-0.5 text-[13px] text-white/80">Start {info.gymName}’s free trial — your details are filled in already.</p>
                <div className="relative mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={startTrial} className="h-11 px-5 rounded-full bg-white text-[#1f8954] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    Start free trial <ArrowRight className="w-4 h-4" />
                  </button>
                  {partner && (
                    <button type="button" onClick={share} disabled={busy !== null} className="h-11 px-4 rounded-full bg-white/15 hover:bg-white/25 ring-1 ring-white/25 text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
                      {busy === 'share' ? <Loader2 className="w-4 h-4 animate-spin" /> : <WhatsAppIcon className="w-4 h-4" color="#ffffff" />} Send to owner
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {partner && (
              <div className="mt-4 rounded-[20px] bg-white/70 dark:bg-white/[0.03] border border-gyment-text/[0.06] p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="m-0 text-[13.5px] font-semibold">Try anything</p>
                  <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">Changes stay in this demo. Reset brings back the sample data — it also happens every night.</p>
                </div>
                <button type="button" onClick={reset} disabled={!info || busy !== null} className="shrink-0 h-10 px-4 rounded-full border border-gyment-text/[0.12] text-[13px] font-semibold inline-flex items-center gap-1.5 hover:border-[#2fae68]/50 cursor-pointer disabled:opacity-60">
                  {busy === 'reset' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />} Reset
                </button>
              </div>
            )}
            {info?.scope === 'view' && (
              <p className="m-0 mt-4 flex items-center justify-center gap-1.5 text-[12.5px] text-gyment-muted"><Share2 className="w-3.5 h-3.5" /> Shared by your Gyment partner · works for 24 hours</p>
            )}
            {note && <p role="status" className="m-0 mt-3 text-center text-[13px] text-gyment-muted">{note}</p>}
          </>
        )}
      </div>
    </main>
  );
}
