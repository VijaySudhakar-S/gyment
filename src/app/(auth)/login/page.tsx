'use client';

import { markJustLoggedIn } from '@/components/pwa/InstallSheet';
import { loadLogo } from '@/lib/gymadmin/logoCache';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { App } from 'antd';
import { CalendarCheck, Lock, Mail, Wallet } from 'lucide-react';
import { loginGymUser } from '@/lib/api/gymadmin/auth.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import type { GymSelectionResponseData } from '@/types/auth';
import { AuthShell, authItem, authStagger, type AuthPanelContent } from '@/components/auth/AuthShell';
import { AuthButton, AuthError, AuthInput, PasswordInput } from '@/components/auth/AuthFields';
import { GymSelectScreen } from '@/components/auth/GymSelectScreen';
import { ContactUs } from '@/components/shared/ContactUs';
import { signupApi } from '@/lib/api/gymadmin/signup.api';
import type { SupportContact } from '@/types/support';

const PANEL: AuthPanelContent = {
  title: (
    <>
      Simplify gym management with <span className="text-[#a7f3c5]">one dashboard</span>
    </>
  ),
  subtitle: 'Members, attendance, payments and reports — for owners, front desk and trainers.',
  chips: [
    { icon: CalendarCheck, label: 'Attendance' },
    { icon: Wallet, label: 'Payments' },
  ],
};

export default function GymLoginPage() {
  const router = useRouter();
  const { message } = App.useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showResetHint, setShowResetHint] = useState(false);
  // trial / plan ended → show how to reach the Gyment team
  const [ended, setEnded] = useState<SupportContact | null>(null);
  const [support, setSupport] = useState<SupportContact | null>(null);
  const [gymSelectionData, setGymSelectionData] = useState<GymSelectionResponseData | null>(null);

  useEffect(() => {
    document.title = 'GYMENT — Gym Staff Login';
  }, []);

  const showContact = () => {
    signupApi.info().then((r) => r.data?.contact && setEnded(r.data.contact)).catch(() => undefined);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setFormError('Please enter both email and password.');
      return;
    }
    setFormError(null);
    setEnded(null);
    setLoading(true);
    try {
      const result = await loginGymUser({ email: cleanEmail, password });

      if (result.requiresGymSelection) {
        setGymSelectionData(result.data);
        return;
      }

      const { data } = result;
      tokenStorage.setSession({ token: data.token, refreshToken: data.refreshtoken, user: data.user });
      markJustLoggedIn();
      try { sessionStorage.setItem('gyment_intro', '1'); localStorage.removeItem('gyment_logo'); } catch {}
      void loadLogo();

      if (data.user.role === 'RECEPTIONIST') router.push('/attendance');
      else if (data.user.role === 'TRAINER') router.push('/trainer');
      else router.push('/dashboard');
    } catch (e) {
      const err = e as Error & { code?: string | null };
      const msg = err?.message || 'Invalid email or password.';
      setFormError(msg);
      if (err?.code === 'SUBSCRIPTION_EXPIRED') showContact();
    } finally {
      setLoading(false);
    }
  };

  const handleGymSelect = async (gymId: string) => {
    if (!gymSelectionData) return;
    setLoading(true);
    try {
      const result = await loginGymUser({ email: gymSelectionData.userEmail, password, gymId });
      if (result.requiresGymSelection) return;
      const { data } = result;
      tokenStorage.setSession({ token: data.token, refreshToken: data.refreshtoken, user: data.user });
      markJustLoggedIn();
      try { sessionStorage.setItem('gyment_intro', '1'); localStorage.removeItem('gyment_logo'); } catch {}
      void loadLogo();
      if (data.user.role === 'RECEPTIONIST') router.push('/attendance');
      else if (data.user.role === 'TRAINER') router.push('/trainer');
      else router.push('/dashboard');
    } catch (e) {
      const err = e as Error & { code?: string | null };
      setFormError(err?.message || 'Failed to select gym. Please try again.');
      if (err?.code === 'SUBSCRIPTION_EXPIRED') showContact();
      setGymSelectionData(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell panel={PANEL}>
      <AnimatePresence mode="wait">
        {gymSelectionData ? (
          <GymSelectScreen
            key="select"
            data={gymSelectionData}
            onSelect={handleGymSelect}
            onBack={() => { setGymSelectionData(null); setPassword(''); setFormError(null); }}
            loading={loading}
          />
        ) : (
          <motion.div key="login" variants={authStagger} initial="hidden" animate="show" exit="exit">
            <motion.div variants={authItem} className="text-center mb-7 sm:mb-8 lg:[@media(max-height:760px)]:mb-6">
              <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">
                Welcome Back
              </h1>
              <p className="mt-1.5 text-[14.5px] text-gyment-muted dark:text-stone-400">
                Please log in to your gym account
              </p>
            </motion.div>

            <motion.div variants={authItem}>
              <AuthError message={formError}>
                {ended && (
                  <div className="mt-3">
                    <ContactUs compact contact={ended} message={`Hi ${ended.name}, my Gyment account (${email.trim()}) has ended. I'd like to continue.`} />
                  </div>
                )}
                {formError?.toLowerCase().includes('super administrator') && (
                  <Link href="/super-admin/login" className="mt-1 block font-bold underline underline-offset-2">
                    Go to Super Admin login →
                  </Link>
                )}
              </AuthError>
            </motion.div>

            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <motion.div variants={authItem}>
                <AuthInput
                  label="Email address"
                  icon={Mail}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  invalid={!!formError && !email.trim()}
                  required
                />
              </motion.div>

              <motion.div variants={authItem}>
                <PasswordInput
                  label="Password"
                  icon={Lock}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  invalid={!!formError && !password}
                  required
                />
              </motion.div>

              <motion.div variants={authItem} className="flex flex-col items-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowResetHint((v) => !v);
                    if (!support) signupApi.info().then((r) => r.data?.contact && setSupport(r.data.contact)).catch(() => undefined);
                  }}
                  className="text-[13px] font-medium text-gyment-muted dark:text-stone-400 hover:text-primary transition-colors cursor-pointer"
                >
                  Forgot password?
                </button>
                <AnimatePresence initial={false}>
                  {showResetHint && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden w-full mt-2"
                    >
                      <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-gyment-text/[0.06] p-3 space-y-2.5 text-[12.5px] text-gyment-muted">
                        <p className="m-0"><b className="text-gyment-text dark:text-white">Front desk or trainer?</b> Ask your gym owner — they can reset it in Team.</p>
                        <p className="m-0"><b className="text-gyment-text dark:text-white">Gym owner?</b> Contact the {support?.name ?? 'Gyment'} team and we’ll send you a new password.</p>
                        {support && <ContactUs compact contact={support} message={`Hi ${support.name}, I forgot my Gyment password. My login email is ${email.trim() || '…'}.`} />}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              <motion.div variants={authItem} className="pt-1">
                <AuthButton type="submit" loading={loading}>
                  Login
                </AuthButton>
              </motion.div>
            </form>
            <motion.p variants={authItem} className="mt-6 text-center text-[13.5px] text-gyment-muted">
              New to Gyment? <Link href="/signup" className="font-semibold !text-primary-dark dark:!text-primary">Create an account</Link>
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthShell>
  );
}
