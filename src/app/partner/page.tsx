'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, Award, Medal, BadgeIndianRupee, Building2, Check, Crown, Gift, Handshake, MonitorPlay, NotebookPen, Repeat, UserRound, Wallet } from 'lucide-react';
import { GymentLogo } from '@/components/auth/AuthShell';
import { ApplyCard, FALLBACK, RevealText, RollingAmount, Slider, inr } from '@/components/dealer/PartnerParts';
import { dealerApi, type DealerProgramInfo } from '@/lib/api/dealer/dealer.api';

const float = (d: number, y = 10) => ({ animate: { y: [0, -y, 0] }, transition: { duration: 5 + d, repeat: Infinity, ease: 'easeInOut' as const, delay: d } });
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Public "Become a partner" page. */
export default function PartnerPage() {
  const [info, setInfo] = useState<DealerProgramInfo | null>(null);
  useEffect(() => {
    dealerApi.program().then(setInfo).catch(() => setInfo(FALLBACK));
  }, []);
  // a refresh always opens at the top (the browser otherwise restores the old scroll spot)
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (!window.location.hash) window.scrollTo(0, 0);
  }, []);
  const p = info ?? FALLBACK;
  const perGym = Math.floor((1000 * p.rate1) / 100);

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-[#f6fbf8] dark:bg-[#0b120e] text-gyment-text">
      {/* soft colour glows */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[900px] overflow-hidden">
        <div className="absolute left-1/2 top-[-260px] -translate-x-1/2 w-[1100px] h-[760px] rounded-full bg-[radial-gradient(closest-side,rgba(47,174,104,0.22),transparent)]" />
        <div className="sb-blob sb-blob-2 absolute right-[-120px] top-[220px] w-[420px] h-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(52,211,153,0.22),transparent)]" />
        <div className="sb-blob sb-blob-3 absolute left-[-140px] top-[320px] w-[420px] h-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(250,204,21,0.14),transparent)]" />
      </div>

      <Nav />

      {/* ───── hero ───── */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6 pt-8 sm:pt-12 text-center">
        <h1 className="m-0 mx-auto mt-5 max-w-[18ch] text-[36px] sm:text-[56px] font-extrabold leading-[1.02] tracking-[-0.045em]">
          <RevealText text="Turn gym owners you know into" delay={0.1} />
          <span className="relative inline-block text-primary-dark dark:text-primary">
            <RevealText text="monthly income" delay={0.45} />
            <motion.svg aria-hidden viewBox="0 0 300 12" className="absolute left-0 -bottom-2 w-full h-3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}>
              <motion.path d="M2 9 C 80 2, 200 2, 298 8" fill="none" stroke="#2fae68" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.6, duration: 0.8 }} />
            </motion.svg>
          </span>
        </h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.18 }} className="m-0 mx-auto mt-5 max-w-[56ch] text-[16px] sm:text-[17px] leading-relaxed text-gyment-muted">
          Show Gyment to gyms near you. When they sign up with your link and pay, you earn {p.rate1}–{p.rate3}% of every payment — again at every renewal.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.26 }} className="mt-7 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => scrollTo('apply')} className="btn-shine group relative overflow-hidden h-12 pl-6 pr-2 rounded-full bg-primary hover:bg-primary-dark text-white text-[15px] font-semibold inline-flex items-center gap-3 shadow-[0_14px_30px_-12px_rgba(47,174,104,0.8)] cursor-pointer">
            Become a partner
            <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center transition-transform group-hover:rotate-45"><ArrowUpRight className="w-4 h-4" /></span>
          </button>
          <button type="button" onClick={() => scrollTo('earn')} className="h-12 px-6 rounded-full bg-white/80 dark:bg-white/[0.06] border border-gyment-text/[0.08] text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer hover:border-primary/40">
            See what you can earn <ArrowDown className="w-4 h-4" />
          </button>
        </motion.div>

        <HeroVisual perGym={perGym} bonus={p.bonus} rate3={p.rate3} />
      </section>

      {/* ───── how it works: taped step cards ───── */}
      <section id="how" className="relative mx-auto max-w-6xl px-4 sm:px-6 mt-20 sm:mt-28 scroll-mt-24">
        <div className="text-center">
          <h2 className="m-0 text-[34px] sm:text-[48px] font-extrabold tracking-[-0.035em]"><RevealText text="Four simple steps" /></h2>
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="m-0 mx-auto mt-3 max-w-[50ch] text-[15.5px] text-gyment-muted">No investment and no target. Show it, share your link, and earn every time your gyms pay.</motion.p>
        </div>
        <div className="mt-12 sm:mt-16 grid gap-10 sm:gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: MonitorPlay, t: 'Show the demo', d: 'Open a sample gym on your phone or laptop — members, fees and QR check-in.', panel: 'from-[#ffe4e1] to-[#ffd2cc]', num: 'text-[#d9534f]', tape: 'bg-[#f08a7e]/80', rot: -4 },
            { icon: Handshake, t: 'They join with your link', d: 'They try it free first. The gym is linked to you for good.', panel: 'from-[#ddf5e6] to-[#c6ecd4]', num: 'text-[#1f8954]', tape: 'bg-[#5cc488]/80', rot: 3 },
            { icon: BadgeIndianRupee, t: 'They pay, you earn', d: `${p.rate1}% of each payment${p.bonus ? `, plus ${inr(p.bonus)} on the first one` : ''}.`, panel: 'from-[#fff6d6] to-[#ffeaa8]', num: 'text-[#9a7400]', tape: 'bg-[#e8c95a]/80', rot: -3 },
            { icon: Repeat, t: 'Every renewal, again', d: p.months ? `Keep earning for ${p.months} months per gym.` : 'Keep earning for as long as the gym keeps paying.', panel: 'from-[#daf6f4] to-[#bdeeea]', num: 'text-[#0f7f78]', tape: 'bg-[#5cc4bc]/80', rot: 4 },
          ].map((c, i) => (
            <motion.div
              key={c.t}
              initial={{ opacity: 0, y: -50, rotate: 0 }}
              whileInView={{ opacity: 1, y: 0, rotate: c.rot }}
              whileHover={{ rotate: 0, y: -6, scale: 1.02 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ type: 'spring', stiffness: 140, damping: 13, delay: i * 0.12 }}
              className="relative mx-auto w-full max-w-[300px] pt-6 cursor-default"
            >
              {/* tape */}
              <span aria-hidden className={`absolute left-1/2 top-0 z-10 -translate-x-1/2 w-12 h-16 rounded-[3px] ${c.tape} shadow-[0_2px_6px_rgba(0,0,0,0.12)] [clip-path:polygon(0_4%,12%_0,25%_5%,40%_0,55%_4%,70%_0,85%_5%,100%_1%,100%_96%,85%_100%,68%_95%,50%_100%,33%_96%,16%_100%,0_95%)]`} style={{ rotate: `${-c.rot * 1.5}deg` }} />
              <div className="rounded-[26px] bg-white dark:bg-[#18221c] p-3 shadow-[0_24px_50px_-26px_rgba(16,40,30,0.45)]">
                <div className={`rounded-[18px] bg-gradient-to-br ${c.panel} dark:from-white/[0.06] dark:to-white/[0.02] px-5 pt-5 pb-6 min-h-[210px]`}>
                  <div className="flex items-start justify-between">
                    <span className={`text-[46px] font-bold leading-none tracking-[-0.04em] ${c.num}`}>0{i + 1}</span>
                    <span className={`w-10 h-10 rounded-xl bg-white/70 dark:bg-white/10 flex items-center justify-center ${c.num}`}><c.icon className="w-5 h-5" /></span>
                  </div>
                  <h3 className="m-0 mt-5 text-[17px] font-bold text-[#14231b] dark:text-white">{c.t}</h3>
                  <p className="m-0 mt-1.5 text-[13.5px] leading-relaxed text-[#14231b]/70 dark:text-white/65">{c.d}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ───── your app ───── */}
      <section className="relative mx-auto max-w-6xl px-4 sm:px-6 mt-20 sm:mt-28 grid gap-10 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="m-0 text-[34px] sm:text-[46px] font-extrabold leading-[1.05] tracking-[-0.035em]">
            <RevealText text="Everything in" />{' '}<span className="text-primary-dark dark:text-primary"><RevealText text="one partner app" delay={0.15} /></span>
          </h2>
          <p className="m-0 mt-4 max-w-[46ch] text-[15.5px] leading-relaxed text-gyment-muted">See every gym you brought, what each one earned you, and when your next payout comes — right on your phone.</p>
          <ul className="m-0 mt-6 p-0 list-none space-y-3">
            {['Share your link on WhatsApp in one tap', 'Know which gyms need a call today', 'Track every rupee, paid straight to your UPI', 'Keep notes on gyms you visited'].map((t, i) => (
              <motion.li key={t} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="flex items-center gap-3 text-[15px] font-medium">
                <span className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center"><Check className="w-3.5 h-3.5" strokeWidth={3} /></span>
                {t}
              </motion.li>
            ))}
          </ul>
          <button type="button" onClick={() => scrollTo('apply')} className="mt-8 h-12 px-6 rounded-full bg-primary hover:bg-primary-dark text-white text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer">Apply now <ArrowRight className="w-4 h-4" /></button>
        </div>
        <AppMock perGym={perGym} />
      </section>

      {/* ───── earnings studio ───── */}
      <section id="earn" className="relative mx-auto max-w-6xl px-4 sm:px-6 mt-20 sm:mt-28 scroll-mt-24">
        <div className="text-center">
          <h2 className="m-0 text-[34px] sm:text-[48px] font-extrabold tracking-[-0.035em]">
            <RevealText text="See what" />{' '}<span className="text-primary-dark dark:text-primary"><RevealText text="you could earn" delay={0.12} /></span>
          </h2>
          <p className="m-0 mx-auto mt-3 max-w-[52ch] text-[15.5px] text-gyment-muted">Drag the sliders. The more of your gyms are paying, the bigger your share of every payment.</p>
        </div>
        <EarnStudio p={p} />
      </section>

      {/* ───── apply ───── */}
      <section id="apply" className="relative mx-auto max-w-6xl px-4 sm:px-6 mt-20 sm:mt-28 pb-24 scroll-mt-20 grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-2 h-8 px-3 rounded-full bg-primary/10 text-primary-dark dark:text-primary text-[12.5px] font-semibold"><Handshake className="w-4 h-4" /> Free to join</span>
          <h2 className="m-0 mt-4 text-[38px] sm:text-[52px] font-extrabold leading-[1.02] tracking-[-0.04em]">
            <RevealText text="Ready to start" as="div" />
            <span className="text-primary-dark dark:text-primary"><RevealText text="earning?" delay={0.2} /></span>
          </h2>
          <p className="m-0 mt-4 max-w-[42ch] text-[15.5px] leading-relaxed text-gyment-muted">It takes about a minute. Here’s what happens next.</p>

          <ol className="relative m-0 mt-8 p-0 list-none">
            <span aria-hidden className="absolute left-[21px] top-3 bottom-3 w-0.5 bg-gradient-to-b from-primary via-primary/40 to-primary/10" />
            {[
              { icon: Handshake, t: 'You apply', d: 'Name, mobile and city — that’s all.', when: 'Today' },
              { icon: BadgeIndianRupee, t: 'We call you', d: 'A quick chat, then we approve your account.', when: 'Within 2 days' },
              { icon: MonitorPlay, t: 'You start sharing', d: 'Log in, share your link and show the demo.', when: 'Same day' },
              { icon: Repeat, t: 'You earn every month', d: `${p.rate1}%+ of every payment, ${p.months ? `for ${p.months} months` : 'for as long as they pay'}.`, when: 'Every renewal' },
            ].map((s, i) => (
              <motion.li key={s.t} initial={{ opacity: 0, x: -14 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ delay: i * 0.1 }} className="relative flex gap-4 pb-6 last:pb-0">
                <span className={`relative z-10 w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center ${i === 3 ? 'app-sidebar-surface text-white shadow-[0_10px_20px_-10px_rgba(31,137,84,0.9)]' : 'bg-white dark:bg-[#18221c] border border-gyment-text/[0.08] text-primary-dark dark:text-primary'}`}>
                  <s.icon className="w-5 h-5" />
                </span>
                <span className="pt-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[16px] font-semibold">{s.t}</span>
                    <span className="h-5 px-2 rounded-full bg-gyment-text/[0.06] text-[11px] font-semibold text-gyment-muted inline-flex items-center">{s.when}</span>
                  </span>
                  <span className="block mt-0.5 text-[14px] text-gyment-muted">{s.d}</span>
                </span>
              </motion.li>
            ))}
          </ol>
        </div>
        <ApplyCard closed={info ? !info.enabled : false} />
      </section>
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-40 px-4 sm:px-6 pt-[calc(0.75rem+env(safe-area-inset-top,0px))]">
      <div className="mx-auto max-w-6xl flex items-center justify-between gap-3">
        <Link href="/" aria-label="Gyment home" className="flex items-center">
          <GymentLogo size="sm" />
        </Link>
        <nav className="hidden md:flex items-center gap-1 h-11 px-1.5 rounded-full bg-white/75 dark:bg-white/[0.06] backdrop-blur-xl border border-gyment-text/[0.06] shadow-sm">
          {[
            { id: 'how', l: 'How it works' },
            { id: 'earn', l: 'Earnings' },
            { id: 'apply', l: 'Apply' },
          ].map((x) => (
            <button key={x.id} type="button" onClick={() => scrollTo(x.id)} className="h-8 px-4 rounded-full text-[13.5px] font-medium text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05] cursor-pointer">{x.l}</button>
          ))}
        </nav>
        <Link href="/dealer/login" className="h-10 px-4 rounded-full bg-[#0f1f17] dark:bg-white !text-white dark:!text-[#0f1f17] text-[13.5px] font-semibold inline-flex items-center gap-1.5">Partner login <ArrowUpRight className="w-4 h-4" /></Link>
      </div>
    </header>
  );
}

/** The glass ₹ sphere on green ripples, with live ripple rings and floating example cards around it. */
function HeroVisual({ perGym, bonus, rate3 }: { perGym: number; bonus: number; rate3: number }) {
  return (
    <div className="relative mx-auto mt-4 w-full max-w-4xl aspect-[16/10] sm:aspect-[16/7]">
      {/* the picture: whole image, centred, soft edges, no animation */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          // fade all four edges into the page (horizontal × vertical masks)
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 18%, #000 82%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 12%, #000 75%, transparent 100%)',
          maskImage: 'linear-gradient(to right, transparent 0%, #000 18%, #000 82%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 12%, #000 75%, transparent 100%)',
          WebkitMaskComposite: 'source-in',
          maskComposite: 'intersect',
        }}
      >
        <motion.div
          className="absolute inset-0"
          // page load: rises in once from a soft blur
          initial={{ opacity: 0, y: 40, scale: 0.88, filter: 'blur(12px)' }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
          transition={{ duration: 1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* then breathes: slow zoom in / out */}
          <motion.div className="absolute inset-0" animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 8, delay: 1.3, repeat: Infinity, ease: 'easeInOut' }}>
          <Image src="/partner/partner-hero.avif" alt="" fill priority sizes="(max-width: 1024px) 100vw, 900px" className="object-cover object-[50%_72%]" />
          </motion.div>
        </motion.div>
      </div>

      {/* floating example cards */}
      <FloatCard className="left-0 sm:left-[4%] top-[14%] sm:top-[22%]" d={0.2}>
        <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary-dark flex items-center justify-center"><Building2 className="w-5 h-5" /></span>
        <span className="text-left">
          <span className="block text-[11.5px] text-gyment-muted">Gym pays ₹1,000</span>
          <span className="block text-[15px] font-bold">You get {inr(perGym)}</span>
        </span>
      </FloatCard>
      <FloatCard className="right-0 sm:right-[4%] top-[6%] sm:top-[12%]" d={0.8}>
        <span className="text-left">
          <span className="block text-[26px] font-extrabold leading-none tracking-[-0.03em]">{rate3}%</span>
          <span className="block mt-1 text-[11.5px] text-gyment-muted">at Gold level</span>
        </span>
        <span className="w-10 h-10 rounded-xl bg-amber-400/20 text-amber-600 flex items-center justify-center"><Crown className="w-5 h-5" /></span>
      </FloatCard>
      {bonus > 0 && (
        <FloatCard className="hidden sm:flex left-[9%] bottom-[16%]" d={1.4}>
          <span className="w-9 h-9 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center"><Gift className="w-4 h-4" /></span>
          <span className="text-[13.5px] font-semibold">+{inr(bonus)} first-payment bonus</span>
        </FloatCard>
      )}
      <FloatCard className="hidden sm:flex right-[7%] bottom-[24%]" d={1.1}>
        <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary-dark flex items-center justify-center"><Repeat className="w-4 h-4" /></span>
        <span className="text-[13.5px] font-semibold">Again at every renewal</span>
      </FloatCard>
    </div>
  );
}

function FloatCard({ className, d, children }: { className: string; d: number; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + d * 0.3, type: 'spring', stiffness: 200, damping: 16 }} className={`absolute flex ${className}`}>
      <motion.div {...float(d)} className="flex items-center gap-3 rounded-2xl bg-white/90 dark:bg-[#141d18]/90 backdrop-blur-xl border border-white/70 dark:border-white/10 px-3.5 py-3 shadow-[0_20px_44px_-22px_rgba(16,60,36,0.55)]">
        {children}
      </motion.div>
    </motion.div>
  );
}

/** A phone showing the real partner app home (illustration with example numbers). */
function AppMock({ perGym }: { perGym: number }) {
  const medals = [
    { l: 'Starter', g: 'from-[#f3c79b] via-[#d98c4a] to-[#a95f24]', I: Medal, on: true },
    { l: 'Silver', g: 'from-[#f1f4f7] via-[#b8c2cc] to-[#7d8a96]', I: Award, on: false },
    { l: 'Gold', g: 'from-[#fff1a8] via-[#f5c518] to-[#c48a00]', I: Crown, on: false },
  ];
  return (
    <div className="relative h-[600px] rounded-[32px] bg-gradient-to-br from-[#e6f7ee] to-[#cdeedb] dark:from-[#14231b] dark:to-[#0f1813] overflow-hidden">
      <span aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-[radial-gradient(closest-side,rgba(47,174,104,0.35),transparent)] blur-2xl" />

      {/* phone */}
      <motion.div
        initial={{ opacity: 0, y: 60, rotate: 0 }}
        whileInView={{ opacity: 1, y: 0, rotate: -3 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ type: 'spring', stiffness: 90, damping: 16 }}
        className="absolute left-1/2 top-9 -translate-x-1/2 w-[260px] h-[520px] rounded-[44px] bg-[#0f1f17] p-2.5 shadow-[0_50px_80px_-30px_rgba(16,60,36,0.7)]"
      >
        <div className="relative w-full h-full rounded-[36px] bg-[#f6fbf8] overflow-hidden">
          <span aria-hidden className="absolute left-1/2 top-2 -translate-x-1/2 w-20 h-5 rounded-full bg-[#0f1f17] z-10" />
          <div className="pt-9 px-3.5 space-y-2.5">
            {/* header */}
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-white shadow-sm flex items-center justify-center"><Image src="/gymentLogo-mark.avif" alt="" width={18} height={18} /></span>
              <div className="leading-tight">
                <div className="text-[10.5px] font-semibold text-[#14231b]">Ravi</div>
                <div className="text-[8px] text-[#5f6f66]">Gyment partner · Starter</div>
              </div>
            </div>
            <div className="text-[15px] font-extrabold tracking-[-0.02em] text-[#14231b]">Hi, Ravi 👋</div>
            {/* wallet */}
            <div className="rounded-2xl bg-gradient-to-br from-[#e6f7ee] to-[#c9ecd8] p-3">
              <div className="text-[8.5px] font-semibold text-[#1f8954]">Ready to be paid</div>
              <div className="text-[22px] font-extrabold leading-none tracking-[-0.03em] text-[#14532d]">{inr(perGym * 2)}</div>
              <div className="mt-2 h-1.5 rounded-full bg-white/70 overflow-hidden">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-[#2fae68] to-[#34d399]" initial={{ width: 0 }} whileInView={{ width: '80%' }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.5 }} />
              </div>
              <div className="mt-1 text-[7.5px] text-[#14532d]/70"><b>{inr(perGym / 2)}</b> more to your first payout</div>
              <div className="mt-2 grid grid-cols-3 gap-1">
                {[['Waiting', perGym], ['Ready', perGym * 2], ['Paid', 0]].map(([l, v]) => (
                  <div key={l as string} className="rounded-lg bg-white/85 px-1.5 py-1">
                    <div className="text-[9px] font-bold text-[#14231b]">{inr(v as number)}</div>
                    <div className="text-[7px] text-[#5f6f66]">{l}</div>
                  </div>
                ))}
              </div>
            </div>
            {/* level */}
            <div className="rounded-2xl bg-white p-3 shadow-sm">
              <div className="text-[9px] font-semibold text-[#14231b]">Your level</div>
              <div className="relative mt-2 flex justify-between px-1">
                <span aria-hidden className="absolute left-4 right-4 top-3 h-0.5 bg-[#14231b]/10" />
                {medals.map((m) => (
                  <div key={m.l} className="relative flex flex-col items-center">
                    <span className={`w-6 h-6 rounded-full bg-gradient-to-br ${m.g} ring-1 ring-white flex items-center justify-center shadow ${m.on ? '' : 'grayscale opacity-40'}`}><m.I className="w-3 h-3 text-white" /></span>
                    <span className="mt-0.5 text-[7px] font-bold text-[#14231b]">{m.l}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* ticket */}
            <div className="rounded-2xl app-sidebar-surface text-white p-3">
              <div className="text-[7.5px] text-white/70">Your partner code</div>
              <div className="font-mono text-[14px] font-bold tracking-[0.05em]">GYM-RAVI24</div>
              <div className="mt-1.5 border-t border-dashed border-white/30" />
              <div className="mt-1.5 h-6 rounded-lg bg-[#25D366] text-[8px] font-semibold flex items-center justify-center">Share on WhatsApp</div>
            </div>
          </div>
          {/* bottom tabs */}
          <div className="absolute left-1/2 bottom-3 -translate-x-1/2 h-8 px-1 rounded-full app-sidebar-surface flex items-center gap-1">
            <span className="h-6 px-2 rounded-full bg-white text-[#1f8954] text-[8px] font-semibold flex items-center">Home</span>
            {[Building2, Wallet, NotebookPen, UserRound].map((Ic, i) => <span key={i} className="w-5 h-5 rounded-full flex items-center justify-center text-white/75"><Ic className="w-3 h-3" /></span>)}
          </div>
        </div>
      </motion.div>

      {/* floating chips */}
      <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.5, type: 'spring' }} className="absolute left-3 sm:left-5 bottom-36 flex">
        <motion.div {...float(0.3, 8)} className="flex items-center gap-2.5 rounded-2xl bg-white/95 dark:bg-[#18221c] px-3.5 py-2.5 shadow-[0_20px_40px_-20px_rgba(16,60,36,0.6)]">
          <span className="w-8 h-8 rounded-xl bg-primary/12 text-primary-dark flex items-center justify-center"><Building2 className="w-4 h-4" /></span>
          <span><span className="block text-[10.5px] text-gyment-muted">Gym paid</span><span className="block text-[13px] font-bold">+{inr(perGym)}</span></span>
        </motion.div>
      </motion.div>
      <motion.div initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.7, type: 'spring' }} className="absolute right-3 sm:right-5 top-40 flex">
        <motion.div {...float(0.9, 8)} className="flex items-center gap-2.5 rounded-2xl bg-[#0f1f17] text-white px-3.5 py-2.5 shadow-xl">
          <span className="w-7 h-7 rounded-full bg-primary flex items-center justify-center"><Check className="w-4 h-4" strokeWidth={3} /></span>
          <span className="text-[12px] font-semibold leading-tight">Payout<br />sent</span>
        </motion.div>
      </motion.div>
    </div>
  );
}

/** Sliders, the level medals, and the earning worked out as a simple sum. */
function EarnStudio({ p }: { p: DealerProgramInfo }) {
  const [gyms, setGyms] = useState(10);
  const [fee, setFee] = useState(1000);
  const levels = [
    { k: 'Starter', r: p.rate1, need: 'From your 1st gym', medal: 'from-[#f3c79b] via-[#d98c4a] to-[#a95f24]', ring: 'ring-[#d98c4a]', icon: Medal },
    { k: 'Silver', r: p.rate2, need: `${p.tier2Gyms}+ paying gyms`, medal: 'from-[#f1f4f7] via-[#b8c2cc] to-[#7d8a96]', ring: 'ring-[#9aa6b2]', icon: Award },
    { k: 'Gold', r: p.rate3, need: `${p.tier3Gyms}+ paying gyms`, medal: 'from-[#fff1a8] via-[#f5c518] to-[#c48a00]', ring: 'ring-[#f5c518]', icon: Crown },
  ];
  const cur = gyms >= p.tier3Gyms ? 2 : gyms >= p.tier2Gyms ? 1 : 0;
  const rate = levels[cur].r;
  const perGym = Math.floor((fee * rate) / 100);
  const monthly = perGym * gyms;
  const next = levels[cur + 1];
  const nextFrom = cur === 0 ? p.tier2Gyms : p.tier3Gyms;

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="mt-10 rounded-[32px] bg-white dark:bg-[#121a16] border border-gyment-text/[0.06] shadow-[0_40px_80px_-50px_rgba(16,60,36,0.6)] overflow-hidden">
      <div className="grid lg:grid-cols-2">
        {/* 1 · inputs + level */}
        <div className="p-6 sm:p-8">
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-gyment-muted">1 · Choose</div>
          <div className="mt-4 space-y-6">
            <Slider label="How many gyms you bring" value={gyms} min={1} max={40} step={1} onChange={setGyms} show={`${gyms} gym${gyms === 1 ? '' : 's'}`} />
            <Slider label="What each gym pays Gyment per month" value={fee} min={500} max={3000} step={100} onChange={setFee} show={inr(fee)} />
          </div>

          <div className="mt-8 text-[12px] font-bold uppercase tracking-[0.08em] text-gyment-muted">2 · Your level</div>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {levels.map((l, i) => {
              const on = i === cur;
              const reached = i <= cur;
              return (
                <div key={l.k} className={`relative rounded-2xl p-3 pt-4 text-center border transition-all ${on ? 'border-transparent bg-gyment-text/[0.03] ring-2 ' + l.ring : 'border-gyment-text/[0.08]'}`}>
                  {on && (
                    <motion.span layoutId="level-here" className="absolute -top-2.5 left-1/2 -translate-x-1/2 h-5 px-2 rounded-full bg-gyment-text text-gyment-bg text-[10px] font-bold whitespace-nowrap inline-flex items-center">You’re here</motion.span>
                  )}
                  {/* medal badge */}
                  <motion.span animate={{ scale: on ? 1.1 : 1, rotate: on ? [0, -8, 8, 0] : 0 }} transition={{ duration: 0.5 }} className={`mx-auto w-12 h-12 rounded-full p-[3px] bg-gradient-to-br ${l.medal} shadow-[0_8px_16px_-8px_rgba(0,0,0,0.45)] flex ${reached ? '' : 'grayscale opacity-45'}`}>
                    <span className={`w-full h-full rounded-full bg-gradient-to-br ${l.medal} flex items-center justify-center ring-1 ring-white/60`}>
                      <l.icon className="w-5 h-5 text-white drop-shadow" />
                    </span>
                  </motion.span>
                  <div className={`mt-2 text-[13px] font-bold ${reached ? 'text-gyment-text' : 'text-gyment-muted'}`}>{l.k}</div>
                  <div className={`text-[20px] font-extrabold tabular-nums leading-tight ${reached ? 'text-gyment-text' : 'text-gyment-text/40'}`}>{l.r}%</div>
                  <div className="text-[10.5px] leading-tight text-gyment-muted">{l.need}</div>
                </div>
              );
            })}
          </div>
          <p className="m-0 mt-3 text-[13px] text-gyment-muted">
            {next ? <>Bring <b className="text-gyment-text">{nextFrom - gyms} more</b> paying gym{nextFrom - gyms === 1 ? '' : 's'} to reach <b className="text-gyment-text">{next.k}</b> and get {next.r}%.</> : <>You’re at the top level 🏆</>}
          </p>
        </div>

        {/* 3 · the result: one big number + a visual sum */}
        <div className="relative overflow-hidden p-6 sm:p-8 bg-gradient-to-br from-[#eefaf3] to-[#d4f0df] dark:from-[#16241c] dark:to-[#0f1712] flex flex-col items-center justify-center text-center">
          <span aria-hidden className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-white/50 dark:bg-white/[0.04]" />
          <span aria-hidden className="absolute -left-10 -bottom-20 w-48 h-48 rounded-full bg-primary/10" />
          <div className="relative text-[14px] font-semibold text-[#1f8954]">You earn every month</div>
          <div className="relative mt-2 text-[60px] sm:text-[76px] font-extrabold leading-none tracking-[-0.05em] text-[#14532d] dark:text-white"><RollingAmount value={monthly} /></div>
          <div className="relative mt-6 flex items-center justify-center gap-2.5">
            <span className="rounded-2xl bg-white/90 dark:bg-white/[0.06] px-4 py-2.5 shadow-sm">
              <span className="block text-[18px] font-bold tabular-nums text-primary-dark dark:text-primary">{inr(perGym)}</span>
              <span className="block text-[11.5px] text-gyment-muted">per gym ({rate}%)</span>
            </span>
            <span className="text-[20px] font-semibold text-gyment-muted">×</span>
            <span className="rounded-2xl bg-white/90 dark:bg-white/[0.06] px-4 py-2.5 shadow-sm">
              <span className="block text-[18px] font-bold tabular-nums text-gyment-text">{gyms}</span>
              <span className="block text-[11.5px] text-gyment-muted">gyms</span>
            </span>
          </div>
          <div className="relative mt-6 h-9 px-4 rounded-full bg-[#14532d] text-white text-[13.5px] font-semibold inline-flex items-center">{inr(monthly * 12)} a year</div>
          <p className="relative m-0 mt-4 text-[11.5px] text-[#14532d]/55 dark:text-white/45">Example only</p>
        </div>
      </div>
    </motion.div>
  );
}

