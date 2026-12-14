'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Confetti } from '@/components/shared/Confetti';
import { ArrowLeft, Building2, Check, Lock, Mail, MapPin, Phone, UserRound, Users, Wallet } from 'lucide-react';
import { AuthShell, authItem, authStagger, type AuthPanelContent } from '@/components/auth/AuthShell';
import { AuthButton, AuthError, AuthInput, PasswordInput } from '@/components/auth/AuthFields';
import { markJustLoggedIn } from '@/components/pwa/InstallSheet';
import { signupApi, type SignupResponse } from '@/lib/api/gymadmin/signup.api';
import { dealerApi } from '@/lib/api/dealer/dealer.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { passwordProblem } from '@/lib/auth/password';
import { ContactUs } from '@/components/shared/ContactUs';
import type { SupportContact } from '@/types/support';

const PANEL: AuthPanelContent = {
  title: (
    <>
      Start your gym on Gyment, <span className="text-[#a7f3c5]">free</span>
    </>
  ),
  subtitle: 'Members, check-ins, payments and trainers in one app.',
  chips: [
    { icon: Users, label: 'Members' },
    { icon: Wallet, label: 'Payments' },
  ],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digits = (v: string) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
type Step = 0 | 1 | 2;
type Errs = Partial<Record<'name' | 'phone' | 'email' | 'password' | 'confirmPassword' | 'gymName' | 'city', string>>;

export default function SignupPage() {
  const router = useRouter();
  const [info, setInfo] = useState<{ enabled: boolean; trialDays: number; contact?: SupportContact } | null>(null);
  // already logged in? (read on the client only)
  const signedInAs = useSyncExternalStore(
    () => () => {},
    () => (tokenStorage.getToken() ? tokenStorage.getUser<{ name?: string; email?: string }>()?.email ?? '' : ''),
    () => '',
  );
  const [ignoreSession, setIgnoreSession] = useState(false);
  const [step, setStep] = useState<Step>(0);
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '', confirmPassword: '', gymName: '', city: '', location: '', website: '' });
  // after the email check: null = not checked yet
  const [account, setAccount] = useState<{ exists: boolean; name: string | null } | null>(null);
  const [checking, setChecking] = useState(false);
  const [errs, setErrs] = useState<Errs>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<SignupResponse | null>(null);
  // partner (dealer) code from a ?ref= link — kept for the whole visit
  const [ref, setRef] = useState<{ code: string; name: string | null; open: boolean; checking: boolean; error: string | null }>({ code: '', name: null, open: false, checking: false, error: null });
  const checkRef = async (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return setRef((x) => ({ ...x, code: '', name: null, error: null }));
    setRef((x) => ({ ...x, code, checking: true, error: null }));
    try {
      const d = await dealerApi.checkCode(code);
      setRef((x) => ({ ...x, code: d.code, name: d.name, checking: false, open: false }));
      try { sessionStorage.setItem('gyment_ref', d.code); } catch {}
    } catch (e) {
      setRef((x) => ({ ...x, name: null, checking: false, error: (e as Error).message }));
    }
  };
  // from a partner's demo: "Start free trial" carries the gym's details
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const pre = { gymName: q.get('gym') ?? '', name: q.get('owner') ?? '', phone: q.get('phone') ?? '' };
    if (!pre.gymName && !pre.name && !pre.phone) return;
    const t = setTimeout(() => setF((x) => ({ ...x, gymName: x.gymName || pre.gymName.slice(0, 80), name: x.name || pre.name.slice(0, 80), phone: x.phone || digits(pre.phone).slice(0, 10) })), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    let code = new URLSearchParams(window.location.search).get('ref') ?? '';
    try { code = code || sessionStorage.getItem('gyment_ref') || ''; } catch {}
    if (code) { const t = setTimeout(() => void checkRef(code), 0); return () => clearTimeout(t); }
  }, []);

  useEffect(() => {
    document.title = 'GYMENT — Create your gym account';
    signupApi.info().then((r) => setInfo(r.data ?? { enabled: true, trialDays: 14 })).catch(() => setInfo({ enabled: true, trialDays: 14 }));
  }, []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setF((x) => ({ ...x, [k]: e.target.value }));
    if (k === 'email' && account) { setAccount(null); setF((x) => ({ ...x, email: e.target.value, password: '', confirmPassword: '' })); }
    if (errs[k as keyof Errs]) setErrs((x) => ({ ...x, [k]: undefined }));
  };

  const checkYou = (): Errs => {
    const e: Errs = {};
    if (!EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email.';
    if (account?.exists) {
      if (!f.password) e.password = 'Enter your password.';
      return e;
    }
    if (f.name.trim().length < 2) e.name = 'Enter your name.';
    if (digits(f.phone).length !== 10) e.phone = 'Enter a 10-digit mobile number.';
    const pw = passwordProblem(f.password);
    if (pw) e.password = pw;
    else if (f.confirmPassword !== f.password) e.confirmPassword = 'Passwords don’t match.';
    return e;
  };

  const next = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!account) {
      // first: is this email already a Gyment login?
      if (!EMAIL_RE.test(f.email.trim())) { setErrs({ email: 'Enter a valid email.' }); setFormError('Enter a valid email.'); return; }
      setErrs({}); setFormError(null); setChecking(true);
      try {
        const r = await signupApi.checkEmail(f.email.trim());
        setAccount(r.data ?? { exists: false, name: null });
      } catch (err) {
        setFormError((err as Error).message || 'Could not check this email.');
      } finally {
        setChecking(false);
      }
      return;
    }
    const e = checkYou();
    setErrs(e);
    setFormError(Object.values(e)[0] ?? null);
    if (!Object.keys(e).length) { setFormError(null); setStep(1); }
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Errs = {};
    if (f.gymName.trim().length < 2) e.gymName = 'Enter your gym’s name.';
    if (f.city.trim().length < 2) e.city = 'Enter your city.';
    setErrs(e);
    if (Object.keys(e).length) { setFormError(Object.values(e)[0] ?? null); return; }
    setFormError(null);
    setLoading(true);
    try {
      const r = await signupApi.create(
        account?.exists
          ? { email: f.email.trim(), password: f.password, gymName: f.gymName, city: f.city, location: f.location, website: f.website, ref: ref.name ? ref.code : undefined }
          : { ...f, phone: digits(f.phone), email: f.email.trim(), ref: ref.name ? ref.code : undefined },
      );
      if (!r.data) throw new Error(r.message || 'Could not create your account.');
      tokenStorage.setSession({ token: r.data.token, refreshToken: r.data.refreshtoken, user: r.data.user });
      markJustLoggedIn();
      try { sessionStorage.setItem('gyment_intro', '1'); localStorage.removeItem('gyment_logo'); } catch {}
      setDone(r.data);
      setStep(2);
    } catch (err) {
      const x = err as Error & { field?: keyof Errs | null };
      setFormError(x.message || 'Could not create your account.');
      if (x.field) {
        setErrs({ [x.field]: x.message });
        if (['name', 'phone', 'email', 'password', 'confirmPassword'].includes(x.field)) setStep(0);
      }
    } finally {
      setLoading(false);
    }
  };

  const endsOn = done ? new Date(done.trialEndsOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';

  return (
    <AuthShell panel={PANEL} wide hideLogo={step === 2}>
      {signedInAs && !ignoreSession && step < 2 ? (
        <motion.div variants={authStagger} initial="hidden" animate="show" className="text-center">
          <motion.h1 variants={authItem} className="text-[26px] sm:text-[30px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">You’re already logged in</motion.h1>
          <motion.p variants={authItem} className="mt-2 text-[14.5px] text-gyment-muted">
            Logged in as <b className="text-gyment-text dark:text-white">{signedInAs}</b>. To add another gym to this login, continue with the same email.
          </motion.p>
          <motion.div variants={authItem} className="mt-6 space-y-3">
            <AuthButton type="button" onClick={() => router.push('/dashboard')}>Go to dashboard</AuthButton>
            <button type="button" onClick={() => { setIgnoreSession(true); setF((x) => ({ ...x, email: signedInAs })); }} className="w-full h-11 rounded-2xl text-[14px] font-semibold text-gyment-text hover:bg-primary/10 cursor-pointer">
              Add another gym
            </button>
          </motion.div>
        </motion.div>
      ) : info && !info.enabled ? (
        <motion.div variants={authStagger} initial="hidden" animate="show" className="text-center">
          <motion.h1 variants={authItem} className="text-[26px] sm:text-[30px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">Sign-ups are paused</motion.h1>
          <motion.p variants={authItem} className="mt-2 text-[14.5px] text-gyment-muted">We aren’t taking new gyms online right now. Contact us and we’ll set up your gym for you.</motion.p>
          {info.contact && (
            <motion.div variants={authItem} className="mt-6">
              <ContactUs contact={info.contact} message={`Hi ${info.contact.name}, I'd like to start Gyment for my gym.`} />
            </motion.div>
          )}
          <motion.p variants={authItem} className="mt-5 text-[13.5px] text-gyment-muted">Already have an account? <Link href="/login" className="font-semibold !text-primary-dark dark:!text-primary">Log in</Link></motion.p>
        </motion.div>
      ) : (
        <>
          {step < 2 && (
            <div className="mb-6">
              <div className="text-center">
                <h1 className="text-[26px] sm:text-[30px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">Create your gym account</h1>
                <p className="mt-1 text-[14px] text-gyment-muted dark:text-stone-400">
                  {info?.trialDays ?? 14}-day free trial
                </p>
              </div>
              {/* steps: small and centred, so the form stays the focus */}
              <div className="mt-5 flex items-center justify-center gap-2.5" aria-label={`Step ${step + 1} of 2`}>
                {['You', 'Your gym'].map((l, i) => {
                  const doneStep = step > i;
                  const active = step >= i;
                  return (
                    <React.Fragment key={l}>
                      {i > 0 && (
                        <div className="w-12 h-[2px] rounded-full bg-primary/15 overflow-hidden">
                          <motion.div className="h-full bg-primary" initial={false} animate={{ width: active ? '100%' : '0%' }} transition={{ duration: 0.45, ease: 'easeOut' }} />
                        </div>
                      )}
                      <div className="flex items-center gap-1.5">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11.5px] font-bold transition-colors ${active ? 'bg-primary text-white' : 'bg-primary/10 text-gyment-muted'}`}>
                          {doneStep ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : i + 1}
                        </span>
                        <span className={`text-[13px] font-semibold ${active ? 'text-gyment-text dark:text-white' : 'text-gyment-muted'}`}>{l}</span>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          <AuthError message={step < 2 ? formError : null} />

          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.form key="you" onSubmit={next} noValidate className="space-y-3" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
                <AuthInput label="Email address" icon={Mail} type="email" autoComplete="email" value={f.email} onChange={set('email')} invalid={!!errs.email} required autoFocus />
                <AnimatePresence mode="wait" initial={false}>
                  {account?.exists && (
                    <motion.div key="existing" className="space-y-3" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                      <div className="rounded-2xl bg-primary/[0.07] border border-primary/15 px-4 py-3 text-[13.5px] text-gyment-text">
                        <b>Welcome back{account.name ? `, ${account.name}` : ''}!</b> This email already has a Gyment login. Enter its password to add this gym to the same login — you’ll pick the gym when you log in.
                      </div>
                      <PasswordInput label="Your Gyment password" icon={Lock} autoComplete="current-password" value={f.password} onChange={set('password')} invalid={!!errs.password} required />
                    </motion.div>
                  )}
                  {account && !account.exists && (
                    <motion.div key="new" className="space-y-3" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <AuthInput label="Your name" icon={UserRound} autoComplete="name" value={f.name} onChange={set('name')} invalid={!!errs.name} required />
                        <AuthInput label="Mobile number" icon={Phone} type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} invalid={!!errs.phone} required />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <PasswordInput label="Password" icon={Lock} autoComplete="new-password" value={f.password} onChange={set('password')} invalid={!!errs.password} required />
                        <PasswordInput label="Confirm" icon={Lock} autoComplete="new-password" value={f.confirmPassword} onChange={set('confirmPassword')} invalid={!!errs.confirmPassword} required />
                      </div>
                      <p className="m-0 pl-1 text-[12px] text-gyment-muted">At least 8 characters, with a letter and a number.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="pt-1"><AuthButton type="submit" loading={checking} loadingLabel="Checking…">Continue</AuthButton></div>
              </motion.form>
            )}

            {step === 1 && (
              <motion.form key="gym" onSubmit={submit} noValidate className="space-y-3" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.25 }}>
                <AuthInput label="Gym name" icon={Building2} autoComplete="organization" value={f.gymName} onChange={set('gymName')} invalid={!!errs.gymName} required />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <AuthInput label="City" icon={MapPin} autoComplete="address-level2" value={f.city} onChange={set('city')} invalid={!!errs.city} required />
                  <AuthInput label="Area (optional)" icon={MapPin} value={f.location} onChange={set('location')} />
                </div>
                {/* honeypot: hidden from people, bots fill it */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="absolute -left-[9999px] w-px h-px opacity-0" aria-hidden />
                {ref.name ? (
                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-primary/[0.08] px-3.5 py-2.5 text-[13.5px]">
                    <span className="text-gyment-text">✓ Referred by <b>{ref.name}</b> <span className="font-mono text-[12px] text-gyment-muted">{ref.code}</span></span>
                    <button type="button" onClick={() => { setRef({ code: '', name: null, open: true, checking: false, error: null }); try { sessionStorage.removeItem('gyment_ref'); } catch {} }} className="text-[12.5px] font-semibold text-gyment-muted hover:text-primary cursor-pointer">Change</button>
                  </div>
                ) : ref.open ? (
                  <div>
                    <div className="flex gap-2">
                      <input value={ref.code} onChange={(e) => setRef((x) => ({ ...x, code: e.target.value.toUpperCase(), error: null }))} onBlur={() => ref.code && void checkRef(ref.code)} placeholder="Partner code, e.g. GYM-RAVI24" aria-label="Partner code" className="flex-1 h-11 px-3.5 rounded-2xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] font-mono text-[14px] text-gyment-text outline-none focus:border-primary" />
                      <button type="button" disabled={!ref.code || ref.checking} onClick={() => void checkRef(ref.code)} className="h-11 px-4 rounded-2xl bg-primary/10 text-primary-dark dark:text-primary text-[13.5px] font-semibold cursor-pointer disabled:opacity-50">{ref.checking ? 'Checking…' : 'Apply'}</button>
                    </div>
                    {ref.error && <p className="m-0 mt-1.5 text-[12.5px] text-red-600">{ref.error}</p>}
                  </div>
                ) : (
                  <button type="button" onClick={() => setRef((x) => ({ ...x, open: true }))} className="text-[13px] font-medium text-gyment-muted hover:text-primary cursor-pointer">Have a partner code?</button>
                )}
                <div className="pt-1"><AuthButton type="submit" loading={loading} loadingLabel="Setting up your gym…">Start free trial</AuthButton></div>
                <button type="button" onClick={() => { setStep(0); setFormError(null); }} className="w-full inline-flex items-center justify-center gap-1.5 text-[13.5px] font-medium text-gyment-muted hover:text-primary cursor-pointer">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
              </motion.form>
            )}

            {step === 2 && done && (
              <motion.div key="done" className="relative text-center py-6" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }}>
                <Confetti />
                <div className="relative mx-auto w-20 h-20">
                  <motion.span aria-hidden className="absolute inset-0 rounded-full bg-primary/25" initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 1.9, opacity: 0 }} transition={{ duration: 1.1, delay: 0.25, ease: 'easeOut' }} />
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 15, delay: 0.1 }} className="relative w-20 h-20 rounded-full bg-primary text-white flex items-center justify-center shadow-[0_18px_40px_-14px_rgba(47,174,104,0.85)]">
                    <svg viewBox="0 0 24 24" className="w-10 h-10" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                      <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.4, ease: 'easeOut' }} />
                    </svg>
                  </motion.div>
                </div>
                <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="m-0 mt-6 text-[13px] font-semibold text-primary-dark dark:text-primary">Account created</motion.p>
                <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }} className="m-0 mt-1 text-[28px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">
                  Welcome to Gyment!
                </motion.h1>
                <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }} className="m-0 mt-2 mx-auto max-w-[34ch] text-[14.5px] leading-relaxed text-gyment-muted">
                  <b className="text-gyment-text dark:text-white">{done.user.gymName}</b> is set up. Your free trial runs till <b className="text-gyment-text dark:text-white">{endsOn}</b>.
                </motion.p>
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mt-7">
                  <AuthButton type="button" onClick={() => router.push('/dashboard')}>Go to dashboard</AuthButton>
                </motion.div>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="m-0 mt-4 text-[12.5px] text-gyment-muted">
                  {done.addedToExistingAccount
                    ? <>Added to your login <b>{done.user.email}</b>. Choose the gym when you log in.</>
                    : <>Log in later with <b>{done.user.email}</b></>}
                </motion.p>
              </motion.div>
            )}
          </AnimatePresence>

          {step < 2 && (
            <p className="mt-5 text-center text-[13.5px] text-gyment-muted">
              Already have an account? <Link href="/login" className="font-semibold !text-primary-dark dark:!text-primary">Log in</Link>
            </p>
          )}
        </>
      )}
    </AuthShell>
  );
}
