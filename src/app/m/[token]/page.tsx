'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Flame, Link2Off, Trophy } from 'lucide-react';
import { AuthShell, type AuthPanelContent } from '@/components/auth/AuthShell';
import { AuthButton, AuthError } from '@/components/auth/AuthFields';
import { PinField } from '@/components/member/PinField';
import { Confetti } from '@/components/shared/Confetti';
import { markJustLoggedIn } from '@/components/pwa/InstallSheet';
import { memberAppApi, memberSession } from '@/lib/api/member/memberApp.api';
import type { MemberInviteInfo, MemberSession } from '@/types/memberApp';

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

type Step = 'pin' | 'confirm';

/** One-time WhatsApp link from the gym: set a PIN (or use the existing one) and you're in. */
export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const [info, setInfo] = useState<MemberInviteInfo | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [newPin, setNewPin] = useState(false); // "existing" members can still choose a separate PIN
  const [step, setStep] = useState<Step>('pin');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<MemberSession | null>(null);

  useEffect(() => {
    document.title = 'GYMENT — Set up your app';
    memberAppApi.inviteInfo(token).then(setInfo).catch((e) => setBad((e as Error).message));
  }, [token]);

  const creating = info && (info.mode !== 'existing' || newPin);

  const finish = async (p: string, c?: string) => {
    setError(null);
    setLoading(true);
    try {
      const s = await memberAppApi.acceptInvite(token, creating ? { pin: p, confirmPin: c, newPin: info?.mode === 'existing' ? true : undefined } : { pin: p });
      memberSession.save(s);
      markJustLoggedIn();
      setDone(s);
    } catch (e) {
      const x = e as Error & { field?: string | null };
      setError(x.message);
      setPin('');
      setConfirm('');
      setStep('pin');
    } finally {
      setLoading(false);
    }
  };

  const onPin = (v: string) => {
    if (creating) {
      setStep('confirm');
      setError(null);
    } else void finish(v);
  };
  const onConfirm = (v: string) => {
    if (v !== pin) {
      setError('The two PINs don’t match. Try again.');
      setPin('');
      setConfirm('');
      setStep('pin');
      return;
    }
    void finish(pin, v);
  };

  if (bad) {
    return (
      <AuthShell panel={PANEL}>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
          <span className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center"><Link2Off className="w-7 h-7" /></span>
          <h1 className="m-0 mt-5 text-[26px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">This link can’t be used</h1>
          <p className="m-0 mt-2 text-[14.5px] text-gyment-muted">{bad}</p>
          <Link href="/member/login" className="mt-6 inline-flex h-12 px-6 rounded-2xl bg-primary !text-white text-[15px] font-semibold items-center">Go to sign in</Link>
        </motion.div>
      </AuthShell>
    );
  }

  return (
    <AuthShell panel={PANEL} hideLogo={Boolean(done)}>
      {!info ? (
        <div className="space-y-3 animate-pulse">
          <div className="mx-auto h-8 w-2/3 rounded-xl bg-gyment-text/[0.06]" />
          <div className="mx-auto h-4 w-1/2 rounded bg-gyment-text/[0.05]" />
          <div className="mt-8 h-14 rounded-2xl bg-gyment-text/[0.05]" />
        </div>
      ) : done ? (
        <motion.div className="relative text-center py-4" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <Confetti />
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 15, delay: 0.1 }} className="mx-auto w-20 h-20 rounded-full bg-primary text-white flex items-center justify-center shadow-[0_18px_40px_-14px_rgba(47,174,104,0.85)]">
            <Check className="w-10 h-10" strokeWidth={3} />
          </motion.div>
          <h1 className="m-0 mt-6 text-[28px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">You’re all set, {done.member.firstName}!</h1>
          <p className="m-0 mt-2 text-[14.5px] text-gyment-muted">Next time, sign in with your mobile number and this PIN.</p>
          <div className="mt-7"><AuthButton type="button" onClick={() => router.replace('/member')}>Open my gym</AuthButton></div>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="text-center mb-7">
            <motion.div initial={{ scale: 0.6, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="mx-auto mb-4 text-[44px] leading-none">👋</motion.div>
            <h1 className="m-0 text-[28px] sm:text-[30px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">Hi {info.firstName}!</h1>
            <p className="m-0 mt-1.5 text-[14.5px] text-gyment-muted">
              {info.mode === 'existing' && !newPin
                ? `You already use Gyment at another gym. Enter that PIN to add ${info.gymName}.`
                : info.mode === 'reset'
                  ? `Create a new PIN for ${info.gymName}.`
                  : `Welcome to ${info.gymName}. Create a 6-digit PIN for your app.`}
            </p>
          </div>

          <AuthError message={error} />

          <AnimatePresence mode="wait">
            {step === 'pin' ? (
              <motion.div key={`pin-${newPin}`} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
                <PinField label={creating ? 'Create your PIN' : 'Your Gyment PIN'} value={pin} onChange={setPin} autoFocus invalid={!!error} onComplete={onPin} />
                {creating && <p className="m-0 mt-2 text-[12.5px] text-gyment-muted">Avoid easy ones like 123456 or 111111.</p>}
              </motion.div>
            ) : (
              <motion.div key="confirm" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }}>
                <PinField label="Type the same PIN again" value={confirm} onChange={setConfirm} autoFocus onComplete={onConfirm} />
                <button type="button" onClick={() => { setStep('pin'); setPin(''); setConfirm(''); }} className="mt-3 text-[13px] font-medium text-gyment-muted hover:text-gyment-text cursor-pointer">Start over</button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-6">
            <AuthButton
              type="button"
              loading={loading}
              loadingLabel="Setting up…"
              disabled={step === 'pin' ? pin.length !== 6 : confirm.length !== 6}
              onClick={() => (step === 'pin' ? onPin(pin) : onConfirm(confirm))}
            >
              {creating ? (step === 'pin' ? 'Continue' : 'Set PIN') : 'Add this gym'}
            </AuthButton>
          </div>

          {info.mode === 'existing' && (
            <button type="button" onClick={() => { setNewPin((v) => !v); setPin(''); setConfirm(''); setStep('pin'); setError(null); }} className="mt-4 w-full text-center text-[13.5px] font-medium text-gyment-muted hover:text-primary cursor-pointer">
              {newPin ? 'Use my existing PIN instead' : 'Forgot it? Create a new PIN for this gym'}
            </button>
          )}
        </motion.div>
      )}
    </AuthShell>
  );
}
