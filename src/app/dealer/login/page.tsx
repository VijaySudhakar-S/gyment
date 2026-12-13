'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRight, Download, Loader2 } from 'lucide-react';
import { GymentLogo } from '@/components/auth/AuthShell';
import { PinField } from '@/components/member/PinField';
import { RevealText } from '@/components/dealer/PartnerParts';
import { useInstallApp } from '@/hooks/useInstallApp';
import { dealerApi, dealerSession } from '@/lib/api/dealer/dealer.api';

const digits = (v: string) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');

/** Partner login — same look as the partners page: sphere image, stacked card, big clean inputs. */
export default function DealerLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<{ text: string; field: 'phone' | 'pin' | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const app = useInstallApp();

  useEffect(() => {
    if (dealerSession.token()) router.replace('/dealer');
  }, [router]);

  const submit = async (e?: React.FormEvent, p = pin) => {
    e?.preventDefault();
    setError(null);
    if (digits(phone).length !== 10) return setError({ text: 'Enter your 10-digit mobile number.', field: 'phone' });
    if (p.length !== 6) return setError({ text: 'Enter your 6-digit PIN.', field: 'pin' });
    setBusy(true);
    try {
      dealerSession.save(await dealerApi.login(digits(phone), p));
      router.replace('/dealer');
    } catch (e2) {
      setError({ text: (e2 as Error).message, field: 'pin' });
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#f6fbf8] dark:bg-[#0b120e] text-gyment-text">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-[-280px] -translate-x-1/2 w-[1000px] h-[700px] rounded-full bg-[radial-gradient(closest-side,rgba(47,174,104,0.2),transparent)]" />
        <div className="sb-blob sb-blob-2 absolute right-[-140px] bottom-[-120px] w-[420px] h-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(52,211,153,0.2),transparent)]" />
      </div>

      <header className="relative mx-auto max-w-6xl px-4 sm:px-6 pt-[calc(1rem+env(safe-area-inset-top,0px))] flex items-center justify-between">
        <Link href="/partner" aria-label="Gyment partners"><GymentLogo size="sm" /></Link>
        <Link href="/partner" className="h-10 px-4 rounded-full bg-white/80 dark:bg-white/[0.06] border border-gyment-text/[0.08] text-[13.5px] font-semibold !text-gyment-text inline-flex items-center hover:border-primary/40">Become a partner</Link>
      </header>

      <main className="relative mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center min-h-[calc(100dvh-80px)]">
        {/* welcome side */}
        <div className="hidden lg:block">
          <h1 className="m-0 text-[52px] font-extrabold leading-[1.02] tracking-[-0.045em]">
            <RevealText text="Welcome back," as="div" />
            <span className="text-primary-dark dark:text-primary"><RevealText text="partner" delay={0.2} /></span>
          </h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="m-0 mt-4 max-w-[40ch] text-[16px] leading-relaxed text-gyment-muted">
            See your gyms, what you’ve earned and your next payout.
          </motion.p>
          <motion.div
            aria-hidden
            initial={{ opacity: 0, y: 30, scale: 0.92, filter: 'blur(10px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="relative mt-6 w-full max-w-[560px] aspect-[16/9]"
            style={{
              WebkitMaskImage: 'linear-gradient(to right, transparent, #000 15%, #000 85%, transparent), linear-gradient(to bottom, transparent, #000 15%, #000 80%, transparent)',
              maskImage: 'linear-gradient(to right, transparent, #000 15%, #000 85%, transparent), linear-gradient(to bottom, transparent, #000 15%, #000 80%, transparent)',
              WebkitMaskComposite: 'source-in',
              maskComposite: 'intersect',
            }}
          >
            <motion.div className="absolute inset-0" animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: 1.3 }}>
              <Image src="/partner/partner-hero.avif" alt="" fill priority sizes="560px" className="object-cover" />
            </motion.div>
          </motion.div>
        </div>

        {/* login card */}
        <div className="relative mx-auto w-full max-w-[440px]">
          <motion.span aria-hidden className="absolute inset-0 rounded-[32px] bg-gradient-to-br from-[#d4f0df] to-[#b9e6cb] dark:from-[#1b2e22] dark:to-[#142219]" initial={{ opacity: 0 }} animate={{ opacity: 1, rotate: [5, 7, 5], x: [14, 18, 14], y: [12, 8, 12] }} transition={{ opacity: { duration: 0.5 }, default: { duration: 6, repeat: Infinity, ease: 'easeInOut' } }} />
          <motion.span aria-hidden className="absolute inset-0 rounded-[32px] bg-white/80 dark:bg-white/[0.05] border border-primary/15" initial={{ opacity: 0 }} animate={{ opacity: 1, rotate: [-3, -5, -3], x: [-10, -14, -10], y: [8, 12, 8] }} transition={{ opacity: { duration: 0.5, delay: 0.1 }, default: { duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 0.4 } }} />

          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 18 }} className="relative rounded-[32px] bg-white dark:bg-[#121a16] border border-gyment-text/[0.06] p-7 sm:p-9 shadow-[0_40px_70px_-40px_rgba(16,60,36,0.6)]">
            <div className="font-mono text-[12px] font-semibold tracking-[0.12em] text-gyment-muted">PARTNER LOGIN</div>
            <h2 className="m-0 mt-3 text-[28px] font-bold leading-[1.15] tracking-[-0.02em] lg:hidden">Welcome back</h2>
            <h2 className="m-0 mt-3 text-[28px] font-bold leading-[1.15] tracking-[-0.02em] hidden lg:block">Log in to your account</h2>

            <form onSubmit={submit} noValidate className="mt-7 space-y-6">
              <label className="block">
                <span className="text-[13px] font-medium text-gyment-muted">Mobile number</span>
                <span className={`mt-1 flex items-center gap-3 border-b-2 transition-colors focus-within:border-primary ${error?.field === 'phone' ? 'border-red-400' : 'border-gyment-text/15'}`}>
                  <span className="text-[19px] font-semibold text-gyment-muted">+91</span>
                  <input type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={phone} onChange={(e) => { setError(null); setPhone(e.target.value); }} className="flex-1 min-w-0 h-12 bg-transparent outline-none text-[19px] font-semibold text-gyment-text placeholder:text-gyment-text/25 placeholder:font-medium" />
                </span>
              </label>
              <PinField label="PIN" value={pin} onChange={(v) => { setError(null); setPin(v); }} invalid={error?.field === 'pin'} onComplete={(v) => digits(phone).length === 10 && void submit(undefined, v)} />

              <div className="min-h-[20px]">{error && <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="m-0 text-[13.5px] font-medium text-red-600">{error.text}</motion.p>}</div>

              <motion.button whileTap={{ scale: 0.98 }} type="submit" disabled={busy} className="btn-shine relative overflow-hidden w-full h-12 rounded-2xl bg-primary hover:bg-primary-dark text-white text-[15.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 transition-colors shadow-[0_12px_24px_-12px_rgba(47,174,104,0.9)]">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Log in {!busy && <ArrowRight className="w-4 h-4" />}
              </motion.button>
            </form>

            <div className="mt-6 flex items-center justify-between gap-3 text-[13px]">
              <span className="text-gyment-muted">New here? <Link href="/partner" className="font-semibold !text-primary-dark dark:!text-primary">Apply</Link></span>
              <span className="text-gyment-muted">Forgot PIN? Contact us</span>
            </div>

            {!app.installed && (app.canPrompt || app.isIos) && (
              <button type="button" onClick={() => void app.install()} className="mt-6 w-full flex items-center gap-3 rounded-2xl bg-primary/[0.07] hover:bg-primary/[0.11] px-4 py-3 text-left cursor-pointer transition-colors">
                <span className="w-10 h-10 shrink-0 rounded-xl bg-primary text-white flex items-center justify-center"><Download className="w-5 h-5" /></span>
                <span>
                  <span className="block text-[14px] font-semibold text-gyment-text">Install the partner app</span>
                  <span className="block text-[12.5px] text-gyment-muted">Open it from your home screen like any app.</span>
                </span>
              </button>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
