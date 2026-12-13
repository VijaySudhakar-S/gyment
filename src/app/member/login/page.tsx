'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronRight, Flame, Loader2, Phone, Trophy } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { waTo } from '@/lib/share/workoutMessages';
import { AuthShell, authItem, authStagger, type AuthPanelContent } from '@/components/auth/AuthShell';
import { AuthButton, AuthError, AuthInput } from '@/components/auth/AuthFields';
import { PinField } from '@/components/member/PinField';
import { markJustLoggedIn } from '@/components/pwa/InstallSheet';
import { memberAppApi, memberSession } from '@/lib/api/member/memberApp.api';
import type { MemberGymChoice, MemberPinHelp, MemberSession } from '@/types/memberApp';

const PANEL: AuthPanelContent = {
  title: (
    <>
      Your gym, <span className="text-[#a7f3c5]">in your pocket</span>
    </>
  ),
  subtitle: 'Check in, follow your workout and keep your streak going.',
  chips: [
    { icon: Flame, label: 'Streaks' },
    { icon: Trophy, label: 'Leaderboard' },
  ],
};

const digits = (v: string) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');

export default function MemberLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<{ text: string; code?: string | null } | null>(null);
  const [shake, setShake] = useState(0);
  const [loading, setLoading] = useState(false);
  const [gyms, setGyms] = useState<MemberGymChoice[] | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    document.title = 'GYMENT — Member sign in';
    if (memberSession.token()) router.replace('/member');
  }, [router]);

  const done = (s: MemberSession) => {
    memberSession.save(s);
    markJustLoggedIn();
    router.replace('/member');
  };

  const submit = async (gymId?: string, pinOverride?: string) => {
    const p = pinOverride ?? pin;
    if (digits(phone).length !== 10) return setError({ text: 'Enter your 10-digit mobile number.' });
    if (p.length !== 6) return setError({ text: 'Enter your 6-digit PIN.' });
    setError(null);
    setLoading(true);
    try {
      const r = await memberAppApi.login(digits(phone), p, gymId);
      if (r.requiresGymSelection) setGyms(r.gyms);
      else done(r.session);
    } catch (e) {
      const x = e as Error & { code?: string | null };
      setError({ text: x.message, code: x.code });
      setShake((n) => n + 1);
      if (x.code !== 'NOT_SET_UP') setPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell panel={PANEL}>
      <AnimatePresence mode="wait">
        {gyms ? (
          <motion.div key="gyms" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.25 }}>
            <h1 className="m-0 text-center text-[28px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">Choose your gym</h1>
            <p className="m-0 mt-1.5 mb-6 text-center text-[14px] text-gyment-muted">You’re a member at {gyms.length} gyms.</p>
            <div className="space-y-3">
              {gyms.map((g, i) => (
                <motion.button
                  key={g.gymId}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 * i }}
                  whileTap={{ scale: 0.985 }}
                  disabled={loading}
                  onClick={() => submit(g.gymId)}
                  className="group w-full flex items-center gap-4 rounded-[22px] border border-white dark:border-white/10 bg-white/90 dark:bg-white/[0.04] p-4 text-left shadow-[0_10px_30px_-20px_rgba(16,60,36,0.45)] hover:border-primary/40 cursor-pointer"
                >
                  <span className="w-12 h-12 shrink-0 rounded-2xl app-sidebar-surface text-white text-[18px] font-extrabold flex items-center justify-center">{g.name.charAt(0).toUpperCase()}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-[16px] font-bold text-gyment-text dark:text-white">{g.name}</span>
                    {g.place && <span className="block truncate text-[12.5px] text-gyment-muted">{g.place}</span>}
                  </span>
                  <span className="w-9 h-9 shrink-0 rounded-full bg-primary/10 text-primary-dark group-hover:bg-primary group-hover:text-white flex items-center justify-center transition-colors">
                    <ChevronRight className="w-4.5 h-4.5" />
                  </span>
                </motion.button>
              ))}
            </div>
            <button type="button" onClick={() => { setGyms(null); setPin(''); }} className="mt-6 w-full inline-flex items-center justify-center gap-1.5 text-[13.5px] font-medium text-gyment-muted hover:text-gyment-text cursor-pointer">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          </motion.div>
        ) : (
          <motion.div key="login" variants={authStagger} initial="hidden" animate="show" exit={{ opacity: 0 }}>
            <motion.div variants={authItem} className="text-center mb-7">
              <h1 className="m-0 text-[28px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">Member sign in</h1>
              <p className="m-0 mt-1.5 text-[14.5px] text-gyment-muted">Use your mobile number and app PIN.</p>
            </motion.div>

            <motion.div variants={authItem}>
              <AuthError message={error?.text ?? null}>
                {error?.code === 'NOT_SET_UP' && <span className="mt-1 block text-[12.5px]">The front desk can send it in one tap from your member page.</span>}
              </AuthError>
            </motion.div>

            <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate className="space-y-5">
              <motion.div variants={authItem}>
                <AuthInput label="Mobile number" icon={Phone} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} invalid={!!error && digits(phone).length !== 10} required />
              </motion.div>
              <motion.div variants={authItem} key={shake}>
                <PinField label="App PIN" value={pin} onChange={setPin} invalid={!!error && error.code !== 'NOT_SET_UP' && shake > 0 && !pin} onComplete={(v) => digits(phone).length === 10 && void submit(undefined, v)} />
              </motion.div>
              <motion.div variants={authItem} className="pt-1">
                <AuthButton type="submit" loading={loading} loadingLabel="Signing in…">Sign in</AuthButton>
              </motion.div>
            </form>

            <motion.div variants={authItem} className="mt-5 text-center">
              <button type="button" onClick={() => setHelp((v) => !v)} className="text-[13.5px] font-medium text-gyment-muted hover:text-primary cursor-pointer">
                First time here, or forgot your PIN?
              </button>
              <AnimatePresence initial={false}>
                {help && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <p className="m-0 mt-2 text-[13px] leading-relaxed text-gyment-muted">
                      Ask your gym to <b className="text-gyment-text dark:text-white">send you the app link</b> on WhatsApp. Open it and set a new 6-digit PIN — that’s it.
                    </p>
                    <AskGym phone={digits(phone)} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthShell>
  );
}

/** Forgot PIN: find this mobile's gym(s) and open WhatsApp to them with a ready message. */
function AskGym({ phone }: { phone: string }) {
  const [busy, setBusy] = useState(false);
  const [gyms, setGyms] = useState<MemberPinHelp[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const text = `Hi, I forgot my Gyment app PIN. Please send me a new app link. My mobile number is ${phone}.`;

  const ask = async () => {
    setNote(null);
    if (phone.length !== 10) return setNote('Enter your mobile number above first.');
    setBusy(true);
    try {
      const list = await memberAppApi.pinHelp(phone);
      if (list.length === 1) window.open(waTo(list[0].whatsapp, text), '_blank', 'noopener');
      else if (list.length === 0) setNote('We couldn’t find a gym for this number. Please ask at the front desk.');
      setGyms(list.length > 1 ? list : null);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      <button type="button" onClick={() => void ask()} disabled={busy} className="h-10 px-4 rounded-full bg-[#25D366] hover:bg-[#1ebe5a] !text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-70">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <WhatsAppIcon className="w-4 h-4" color="#ffffff" />} Ask your gym
      </button>
      {note && <p className="m-0 mt-2 text-[12.5px] text-red-600">{note}</p>}
      {gyms && (
        <div className="mt-3 text-left rounded-2xl border border-gyment-text/[0.08] divide-y divide-gyment-text/[0.06] overflow-hidden">
          {gyms.map((g) => (
            <a key={g.gymId} href={waTo(g.whatsapp, text)} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-3 h-14 !text-gyment-text hover:bg-gyment-text/[0.03]">
              <span className="w-9 h-9 rounded-xl app-sidebar-surface text-white font-bold flex items-center justify-center">{g.name.charAt(0).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold truncate">{g.name}</span>
                {g.place && <span className="block text-[12px] text-gyment-muted truncate">{g.place}</span>}
              </span>
              <WhatsAppIcon className="w-4 h-4" color="#25D366" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
