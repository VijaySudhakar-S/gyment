'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { PinField } from '@/components/member/PinField';
import { Confetti } from '@/components/shared/Confetti';
import { dealerApi, type DealerProgramInfo } from '@/lib/api/dealer/dealer.api';

const digits = (v: string) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
export const inr = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;
export const FALLBACK: DealerProgramInfo = { enabled: true, rate1: 20, rate2: 25, rate3: 30, tier2Gyms: 10, tier3Gyms: 25, bonus: 300, holdDays: 15, minPayout: 500, months: 0 };

/* ───────── text reveal ───────── */

/** Words rise in one by one from a soft blur (once, when scrolled into view). */
export function RevealText({ text, className = '', delay = 0, as = 'span' }: { text: string; className?: string; delay?: number; as?: 'span' | 'div' }) {
  const Tag = as === 'div' ? motion.div : motion.span;
  return (
    <Tag className={className} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-40px' }} transition={{ staggerChildren: 0.06, delayChildren: delay }} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="inline-block whitespace-pre"
          variants={{ hidden: { opacity: 0, y: '0.45em', filter: 'blur(8px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } } }}
        >
          {w}{' '}
        </motion.span>
      ))}
    </Tag>
  );
}

/* ───────── earnings calculator ───────── */

export function RollingAmount({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => inr(v));
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.5, ease: 'easeOut' });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span className="tabular-nums">{text}</motion.span>;
}

export function Slider({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="text-[13.5px] font-medium text-gyment-muted">{label}</span>
        <span className="text-[15px] font-bold text-gyment-text tabular-nums">{show}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full h-2 rounded-full appearance-none cursor-pointer accent-[#2fae68]"
        style={{ background: `linear-gradient(to right, #2fae68 ${pct}%, rgba(127,127,127,0.18) ${pct}%)` }}
      />
    </label>
  );
}

export function Calculator({ p }: { p: DealerProgramInfo }) {
  const [gyms, setGyms] = useState(10);
  const [fee, setFee] = useState(1000);
  const rate = gyms >= p.tier3Gyms ? p.rate3 : gyms >= p.tier2Gyms ? p.rate2 : p.rate1;
  const level = gyms >= p.tier3Gyms ? 'Gold' : gyms >= p.tier2Gyms ? 'Silver' : 'Starter';
  const monthly = useMemo(() => Math.floor((fee * rate) / 100) * gyms, [fee, rate, gyms]);
  return (
    <div className="rounded-[26px] bg-white/85 dark:bg-white/[0.04] border border-gyment-text/[0.06] p-5 sm:p-6 shadow-[0_24px_50px_-34px_rgba(16,60,36,0.6)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[13px] font-semibold text-gyment-muted">You could earn</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[44px] sm:text-[52px] font-extrabold leading-none tracking-[-0.04em] text-primary-dark dark:text-primary"><RollingAmount value={monthly} /></span>
            <span className="text-[15px] font-semibold text-gyment-muted">/ month</span>
          </div>
        </div>
        <motion.span key={level} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`h-8 px-3 rounded-full text-[12.5px] font-bold inline-flex items-center ${level === 'Gold' ? 'bg-amber-400/20 text-amber-700 dark:text-amber-400' : level === 'Silver' ? 'bg-slate-400/20 text-slate-600 dark:text-slate-300' : 'bg-primary/10 text-primary-dark dark:text-primary'}`}>
          {level} · {rate}%
        </motion.span>
      </div>
      <div className="mt-5 space-y-5">
        <Slider label="Gyms you bring" value={gyms} min={1} max={40} step={1} onChange={setGyms} show={`${gyms} gym${gyms === 1 ? '' : 's'}`} />
        <Slider label="Their monthly fee to Gyment" value={fee} min={500} max={3000} step={100} onChange={setFee} show={inr(fee)} />
      </div>
      <p className="m-0 mt-4 text-[12.5px] text-gyment-muted">
        That’s <b className="text-gyment-text">{inr(monthly * 12)}</b> a year{p.bonus ? <>, plus <b className="text-gyment-text">{inr(p.bonus * gyms)}</b> in first-payment bonuses</> : null}.
      </p>
    </div>
  );
}

/* ───────── application: 3 short steps ───────── */

const ABOUT = ['I sell gym equipment or supplements', 'I’m a trainer or coach', 'I know gym owners personally', 'Something else'];
const STEPS = ['You', 'About you', 'Login PIN'] as const;

function BigInput(props: React.InputHTMLAttributes<HTMLInputElement> & { bad?: boolean; label: string }) {
  const { bad, label, className = '', ...rest } = props;
  return (
    <label className="block">
      <span className="text-[13px] font-medium text-gyment-muted">{label}</span>
      <input
        {...rest}
        className={`mt-1 w-full h-12 bg-transparent border-0 border-b-2 rounded-none px-0 text-[19px] font-semibold text-gyment-text placeholder:text-gyment-text/25 placeholder:font-medium outline-none transition-colors focus:border-primary ${bad ? 'border-red-400' : 'border-gyment-text/15'} ${className}`}
      />
    </label>
  );
}

export function ApplyCard({ closed }: { closed: boolean }) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [f, setF] = useState({ name: '', phone: '', city: '', area: '', email: '', about: '', website: '' });
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState<{ text: string; field: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setErr(null);
    setF({ ...f, [k]: e.target.value });
  };

  const check = (): { text: string; field: string } | null => {
    if (i === 0) {
      if (f.name.trim().length < 3) return { text: 'Please enter your full name.', field: 'name' };
      if (digits(f.phone).length !== 10) return { text: 'Enter a 10-digit mobile number.', field: 'phone' };
    }
    if (i === 1) {
      if (f.city.trim().length < 2) return { text: 'Please enter your city.', field: 'city' };
      if (!f.about) return { text: 'Pick the one that fits you best.', field: 'about' };
    }
    return null;
  };
  const go = (to: number) => {
    setDir(to > i ? 1 : -1);
    setErr(null);
    setI(to);
  };
  const submit = async (c = confirm) => {
    if (pin.length !== 6) return setErr({ text: 'Choose a 6-digit PIN.', field: 'pin' });
    if (pin !== c) return setErr({ text: 'The two PINs don’t match.', field: 'pin' });
    if (!agree) return setErr({ text: 'Please read and accept the partner terms.', field: 'terms' });
    setBusy(true);
    setErr(null);
    try {
      const r = await dealerApi.apply({ ...f, phone: digits(f.phone), pin, confirmPin: c, acceptTerms: agree });
      setDone(r.name);
    } catch (e2) {
      const x = e2 as Error & { field?: string | null };
      const back = x.field === 'name' || x.field === 'phone' ? 0 : x.field === 'city' ? 1 : null;
      if (back !== null) go(back);
      setErr({ text: x.message, field: x.field ?? '' });
    } finally {
      setBusy(false);
    }
  };
  const next = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (i === 2) return void submit();
    const bad = check();
    if (bad) return setErr(bad);
    go(i + 1);
  };

  return (
    <div className="relative mx-auto w-full max-w-[480px]">
      {/* stacked card behind */}
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-[32px] bg-gradient-to-br from-[#d4f0df] to-[#b9e6cb] dark:from-[#1b2e22] dark:to-[#142219] shadow-[0_20px_40px_-30px_rgba(16,60,36,0.6)]"
        initial={{ rotate: 0, x: 0, y: 0, opacity: 0 }}
        animate={{ opacity: 1, rotate: [5 + i, 7 + i, 5 + i], x: [14, 18, 14], y: [12, 8, 12] }}
        transition={{ opacity: { duration: 0.5 }, default: { duration: 6, repeat: Infinity, ease: 'easeInOut' } }}
      />
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-[32px] bg-white/80 dark:bg-white/[0.05] border border-primary/15"
        initial={{ rotate: 0, opacity: 0 }}
        animate={{ opacity: 1, rotate: [-3 - i, -5 - i, -3 - i], x: [-10, -14, -10], y: [8, 12, 8] }}
        transition={{ opacity: { duration: 0.5, delay: 0.1 }, default: { duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 0.4 } }}
      />

      <div className="relative rounded-[32px] bg-white dark:bg-[#121a16] border border-gyment-text/[0.06] p-7 sm:p-9 shadow-[0_40px_70px_-40px_rgba(16,60,36,0.6)] min-h-[440px] flex flex-col">
        <AnimatePresence mode="wait">
          {done ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="my-auto py-6 text-center">
              <Confetti />
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }} className="mx-auto w-16 h-16 rounded-full bg-primary/12 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-primary" />
              </motion.span>
              <h2 className="m-0 mt-5 text-[26px] font-extrabold tracking-[-0.02em]">Thanks, {done.split(' ')[0]}!</h2>
              <p className="m-0 mt-2 mx-auto max-w-[30ch] text-[15px] leading-relaxed text-gyment-muted">We’ll call you within 2 working days. Once approved, log in with your mobile and PIN.</p>
              <Link href="/dealer/login" className="mt-7 inline-flex h-12 px-7 rounded-2xl bg-primary !text-white text-[15px] font-semibold items-center">Go to partner login</Link>
            </motion.div>
          ) : closed ? (
            <motion.p key="closed" className="m-0 my-auto text-center text-[15px] text-gyment-muted">We’re not taking new partners right now. Please check back soon.</motion.p>
          ) : (
            <motion.form key="wizard" onSubmit={next} noValidate className="flex flex-col flex-1">
              {/* progress dashes */}
              <div className="flex items-center gap-2" aria-label={`Step ${i + 1} of 3`}>
                {STEPS.map((_, k) => (
                  <span key={k} className="h-1.5 flex-1 rounded-full bg-gyment-text/[0.1] overflow-hidden">
                    <motion.span className="block h-full rounded-full bg-primary" initial={false} animate={{ width: k <= i ? '100%' : '0%' }} transition={{ duration: 0.35 }} />
                  </span>
                ))}
              </div>

              <div className="relative flex-1 mt-7 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={i} initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -40 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
                    <div className="font-mono text-[12px] font-semibold tracking-[0.12em] text-gyment-muted">STEP {String(i + 1).padStart(2, '0')} · {STEPS[i].toUpperCase()}</div>

                    {i === 0 && (
                      <>
                        <h3 className="m-0 mt-3 text-[26px] font-bold leading-[1.15] tracking-[-0.02em]">Let’s get to know you</h3>
                        <div className="mt-6 space-y-5">
                          <BigInput label="Full name" placeholder="Ravi Kumar" autoComplete="name" value={f.name} onChange={set('name')} bad={err?.field === 'name'} />
                          <BigInput label="Mobile number" placeholder="98765 43210" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} bad={err?.field === 'phone'} />
                        </div>
                      </>
                    )}
                    {i === 1 && (
                      <>
                        <h3 className="m-0 mt-3 text-[26px] font-bold leading-[1.15] tracking-[-0.02em]">Hi {f.name.split(' ')[0]}! Where are you based?</h3>
                        <div className="mt-5 grid grid-cols-2 gap-4">
                          <BigInput label="City" autoFocus placeholder="Coimbatore" value={f.city} onChange={set('city')} bad={err?.field === 'city'} />
                          <BigInput label="Area (optional)" placeholder="RS Puram" value={f.area} onChange={set('area')} />
                        </div>
                        <div className="mt-6 text-[13px] font-medium text-gyment-muted">How do you know gym owners?</div>
                        <div role="radiogroup" className="mt-2 grid grid-cols-1 gap-1.5">
                          {ABOUT.map((a) => {
                            const on = f.about === a;
                            return (
                              <button key={a} type="button" role="radio" aria-checked={on} onClick={() => { setErr(null); setF({ ...f, about: a }); }} className={`w-full flex items-center gap-3 px-3 h-11 text-left cursor-pointer rounded-xl border transition-colors ${on ? 'border-primary bg-primary/[0.06]' : err?.field === 'about' ? 'border-red-300' : 'border-gyment-text/[0.08] hover:border-primary/40'}`}>
                                <span className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${on ? 'border-primary' : 'border-gyment-text/35'}`}>
                                  <motion.span initial={false} animate={{ scale: on ? 1 : 0 }} className="w-2.5 h-2.5 rounded-full bg-primary" />
                                </span>
                                <span className="text-[14.5px] font-medium text-gyment-text">{a}</span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                    {i === 2 && (
                      <>
                        <h3 className="m-0 mt-3 text-[26px] font-bold leading-[1.15] tracking-[-0.02em]">Last one — set your login PIN</h3>
                        <p className="m-0 mt-2 text-[14px] text-gyment-muted">You’ll log in with {digits(f.phone)} and this 6-digit PIN.</p>
                        <div className="mt-5 space-y-4">
                          <PinField label="PIN" value={pin} onChange={(v) => { setErr(null); setPin(v); }} autoFocus invalid={err?.field === 'pin'} />
                          <PinField label="Type it again" value={confirm} onChange={(v) => { setErr(null); setConfirm(v); }} invalid={err?.field === 'pin'} onComplete={(v) => pin.length === 6 && agree && void submit(v)} />
                        </div>
                        <label className={`mt-5 flex items-start gap-3 cursor-pointer rounded-xl p-2 -mx-2 ${err?.field === 'terms' ? 'bg-red-500/[0.06]' : ''}`}>
                          <input type="checkbox" checked={agree} onChange={(e) => { setErr(null); setAgree(e.target.checked); }} className="mt-0.5 w-5 h-5 accent-[#2fae68] cursor-pointer" />
                          <span className="text-[13.5px] leading-snug text-gyment-text">I have read and agree to the <a href="/partner/terms" target="_blank" rel="noreferrer" className="font-semibold !text-primary-dark dark:!text-primary underline">partner terms</a> — how commission, payouts, refunds and TDS work.</span>
                        </label>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
                <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={f.website} onChange={set('website')} />
              </div>

              <div className="min-h-[22px] mt-3">
                <AnimatePresence>{err && <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="m-0 text-[13.5px] font-medium text-red-600">{err.text}</motion.p>}</AnimatePresence>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                {i > 0 ? (
                  <button type="button" onClick={() => go(i - 1)} className="h-12 px-4 -ml-4 rounded-2xl text-[15px] font-semibold text-gyment-muted hover:text-gyment-text inline-flex items-center gap-1.5 cursor-pointer">
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                ) : (
                  <span className="text-[13px] text-gyment-muted">Already a partner? <Link href="/dealer/login" className="font-semibold !text-primary-dark dark:!text-primary">Log in</Link></span>
                )}
                <motion.button whileTap={{ scale: 0.97 }} type="submit" disabled={busy} className="btn-shine relative overflow-hidden h-12 min-w-[140px] px-6 rounded-2xl bg-primary hover:bg-primary-dark text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 transition-colors shadow-[0_12px_24px_-12px_rgba(47,174,104,0.9)]">
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {i === 2 ? 'Send application' : 'Next'}
                  {i < 2 && <ArrowRight className="w-4 h-4" />}
                </motion.button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
