'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { App } from 'antd';
import { AlertCircle, Award, CalendarDays, CheckCircle2, ChevronRight, Copy, Crown, Hourglass, Loader2, Medal, MonitorPlay, Share2, Wallet } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { Empty, Rise, Stagger, fmtDay } from '@/components/member/MemberKit';
import { COMMISSION_LOOK, MintBanner, inr, useDealer } from '@/components/dealer/DealerShell';
import { dealerApi } from '@/lib/api/dealer/dealer.api';
import type { DealerHome } from '@/types/dealer';

const shareText = (h: DealerHome) =>
  `Hi! I use Gyment to run gyms — members, fees, QR check-in and WhatsApp reminders, all on your phone. Try it free for 14 days: ${h.link}`;

/** Partner home: earnings, level, share link, gyms that need a call, recent commission. */
export default function DealerHomePage() {
  const { home, error } = useDealer();
  if (error && !home) return <Empty icon={AlertCircle} title="Couldn’t load your account" hint={error} />;
  if (!home) return <HomeSkeleton />;
  return (
    <Stagger className="space-y-4">
      <Rise>
        <h1 className="m-0 text-[26px] font-extrabold tracking-[-0.03em] text-gyment-text">Hi, {home.name.split(' ')[0]} 👋</h1>
        <p className="m-0 mt-0.5 text-[13.5px] text-gyment-muted">Bring gyms to Gyment, earn on every payment they make.</p>
      </Rise>

      <Rise><Earnings h={home} /></Rise>
      <Rise><Level h={home} /></Rise>
      <Rise><Share h={home} /></Rise>
      {home.attention.length > 0 && <Rise><Attention h={home} /></Rise>}
      <Rise><Recent h={home} /></Rise>
    </Stagger>
  );
}

/** Wallet: what's ready, how close the next payout is, and where the rest of the money is. */
function Earnings({ h }: { h: DealerHome }) {
  const t = h.totals;
  const pct = h.minPayout > 0 ? Math.min(100, (t.ready / h.minPayout) * 100) : 100;
  const short = Math.max(0, h.minPayout - t.ready);
  const steps = [
    { icon: Hourglass, label: 'Waiting', v: t.pending, hint: `${h.holdDays} days after the gym pays`, cls: 'bg-amber-400/15 text-amber-600' },
    { icon: Wallet, label: 'Ready', v: t.ready, hint: 'Sent in the next payout', cls: 'bg-primary/12 text-primary-dark dark:text-primary' },
    { icon: CheckCircle2, label: 'Paid', v: t.paid, hint: 'Already in your UPI', cls: 'bg-sky-500/12 text-sky-600' },
  ];
  return (
    <MintBanner className="!p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[13px] font-semibold text-[#1f8954]">Ready to be paid</div>
          <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mt-1 text-[44px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[#14532d] dark:text-white">
            {inr(t.ready)}
          </motion.div>
        </div>
        <span className="mt-1 h-8 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12px] font-semibold text-gyment-text inline-flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5 text-[#1f8954]" /> {inr(t.thisMonth)} this month
        </span>
      </div>

      {/* progress to the next payout */}
      <div className="mt-4">
        <div className="h-2.5 rounded-full bg-white/70 dark:bg-white/10 overflow-hidden">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-[#2fae68] to-[#34d399]" initial={{ width: 0 }} animate={{ width: `${Math.max(pct, t.ready > 0 ? 4 : 0)}%` }} transition={{ duration: 0.9, ease: 'easeOut', delay: 0.2 }} />
        </div>
        <div className="mt-1.5 flex justify-between text-[12px] text-[#14532d]/70 dark:text-white/60">
          <span>{short > 0 ? <><b className="text-[#14532d] dark:text-white">{inr(short)}</b> more to your {t.paid > 0 ? 'next' : 'first'} payout</> : 'Will be paid in the next payout 🎉'}</span>
          <span>{inr(h.minPayout)}</span>
        </div>
      </div>

      {!h.hasUpi && (
        <Link href="/dealer/me" className="mt-4 flex items-center gap-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 ring-1 ring-amber-500/25 px-3.5 py-2.5 !text-gyment-text">
          <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center"><Wallet className="w-[18px] h-[18px]" /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-[13.5px] font-semibold">Add your UPI ID</span>
            <span className="block text-[12px] text-gyment-muted">So we know where to send your money</span>
          </span>
          <ChevronRight className="w-4 h-4 text-gyment-muted" />
        </Link>
      )}

      {/* where the money is */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {steps.map((st, i) => (
          <div key={st.label} className="relative rounded-2xl bg-white/85 dark:bg-white/[0.06] p-3">
            {i < 2 && <ChevronRight aria-hidden className="absolute -right-[11px] top-1/2 -translate-y-1/2 z-10 w-4 h-4 text-[#1f8954]/50" />}
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${st.cls}`}><st.icon className="w-4 h-4" /></span>
            <div className="mt-2 text-[16px] font-bold tabular-nums text-gyment-text">{inr(st.v)}</div>
            <div className="text-[12px] font-semibold text-gyment-text">{st.label}</div>
            <div className="text-[10.5px] leading-tight text-gyment-muted">{st.hint}</div>
          </div>
        ))}
      </div>
    </MintBanner>
  );
}

const MEDALS = [
  { k: 'starter', label: 'Starter', grad: 'from-[#f3c79b] via-[#d98c4a] to-[#a95f24]', icon: Medal },
  { k: 'silver', label: 'Silver', grad: 'from-[#f1f4f7] via-[#b8c2cc] to-[#7d8a96]', icon: Award },
  { k: 'gold', label: 'Gold', grad: 'from-[#fff1a8] via-[#f5c518] to-[#c48a00]', icon: Crown },
] as const;

/** Level path: three medals on a line; the current one glows, the next shows how far to go. */
function Level({ h }: { h: DealerHome }) {
  const { level } = h;
  const cur = MEDALS.findIndex((m) => m.k === level.key);
  const toGo = level.nextAt ? level.nextAt - h.payingGyms : 0;
  const pct = level.nextAt ? Math.min(100, (h.payingGyms / level.nextAt) * 100) : 100;
  return (
    <section className="rounded-[24px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-[15px] font-semibold text-gyment-text">Your level</h2>
        <span className="text-[12.5px] font-semibold text-primary-dark dark:text-primary">{level.rate}% on every payment</span>
      </div>
      <div className="relative mt-4 px-2">
        {/* track */}
        <span aria-hidden className="absolute left-8 right-8 top-6 h-1 rounded-full bg-gyment-text/[0.08] overflow-hidden">
          <motion.span className="block h-full rounded-full bg-gradient-to-r from-[#d98c4a] via-[#9aa6b2] to-[#f5c518]" initial={{ width: 0 }} animate={{ width: `${Math.min(100, cur * 50 + (cur < 2 ? pct / 2 : 0))}%` }} transition={{ duration: 1, ease: 'easeOut', delay: 0.2 }} />
        </span>
        <div className="relative flex justify-between">
          {MEDALS.map((m, i) => {
            const reached = i <= cur;
            const on = i === cur;
            return (
              <div key={m.k} className="flex flex-col items-center w-16">
                <motion.span
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: on ? 1.12 : 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 + i * 0.1 }}
                  className={`relative w-12 h-12 rounded-full p-[3px] bg-gradient-to-br ${m.grad} shadow-[0_8px_16px_-8px_rgba(0,0,0,0.45)] ${reached ? '' : 'grayscale opacity-40'}`}
                >
                  {on && <motion.span aria-hidden className={`absolute -inset-1.5 rounded-full bg-gradient-to-br ${m.grad} opacity-40 blur-md`} animate={{ opacity: [0.25, 0.6, 0.25] }} transition={{ duration: 2.4, repeat: Infinity }} />}
                  <span className={`relative w-full h-full rounded-full bg-gradient-to-br ${m.grad} ring-1 ring-white/60 flex items-center justify-center`}>
                    <m.icon className="w-5 h-5 text-white drop-shadow" />
                  </span>
                </motion.span>
                <span className={`mt-2 text-[12.5px] font-bold ${reached ? 'text-gyment-text' : 'text-gyment-muted'}`}>{m.label}</span>
                {on && <span className="mt-0.5 h-5 px-2 rounded-full bg-gyment-text text-gyment-bg text-[10px] font-bold inline-flex items-center">You</span>}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-4 rounded-2xl bg-primary/[0.06] px-3.5 py-2.5 text-[13px] text-gyment-text">
        {level.nextAt ? (
          <><b>{toGo} more paying gym{toGo === 1 ? '' : 's'}</b> to {level.nextLabel} — then you get <b>{level.nextRate}%</b>.</>
        ) : (
          <>🏆 You’re at the top level. Thank you!</>
        )}
        {h.bonus > 0 && <span className="block mt-0.5 text-[12px] text-gyment-muted">+{inr(h.bonus)} bonus on every new gym’s first payment.</span>}
      </div>
    </section>
  );
}

/** Ticket-style partner code with the link and the main share actions. */
function Share({ h }: { h: DealerHome }) {
  const { message } = App.useApp();
  const [opening, setOpening] = useState(false);
  const copy = async (what: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(what === 'code' ? h.code : h.link);
      message.success(what === 'code' ? 'Code copied' : 'Link copied');
    } catch {
      message.info(what === 'code' ? h.code : h.link);
    }
  };
  const nativeShare = async () => {
    if (navigator.share) await navigator.share({ title: 'Gyment', text: shareText(h), url: h.link }).catch(() => undefined);
    else await copy('link');
  };
  const demo = async () => {
    setOpening(true);
    try {
      const s = await dealerApi.demo();
      window.open(`/demo#s=${encodeURIComponent(JSON.stringify(s))}`, '_blank', 'noopener');
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setOpening(false);
    }
  };
  return (
    <section>
      {/* ticket */}
      <div className="relative rounded-[24px] app-sidebar-surface text-white overflow-hidden">
        <span aria-hidden className="sb-blob sb-blob-1 absolute -right-10 -top-14 w-48 h-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative p-5">
          <div className="text-[12.5px] font-semibold text-white/70">Your partner code</div>
          <button type="button" onClick={() => copy('code')} className="mt-1 flex items-center gap-2 cursor-pointer group" aria-label="Copy partner code">
            <span className="font-mono text-[28px] font-bold tracking-[0.06em]">{h.code}</span>
            <Copy className="w-4 h-4 text-white/60 group-hover:text-white" />
          </button>
          <p className="m-0 mt-1 text-[12.5px] text-white/70">Gyms that sign up with your link stay yours for good.</p>
        </div>
        {/* perforation */}
        <div aria-hidden className="relative h-5">
          <span className="absolute -left-2.5 top-0 w-5 h-5 rounded-full bg-gyment-bg" />
          <span className="absolute -right-2.5 top-0 w-5 h-5 rounded-full bg-gyment-bg" />
          <span className="absolute left-4 right-4 top-1/2 border-t-2 border-dashed border-white/25" />
        </div>
        <button type="button" onClick={() => copy('link')} className="relative w-full flex items-center gap-2 px-5 pb-4 pt-1 text-left cursor-pointer">
          <span className="flex-1 truncate text-[13px] text-white/85">{h.link.replace(/^https?:\/\//, '')}</span>
          <span className="h-7 px-2.5 rounded-full bg-white/15 text-[11.5px] font-semibold inline-flex items-center gap-1"><Copy className="w-3 h-3" /> Copy link</span>
        </button>
      </div>
      {/* actions */}
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(shareText(h))}`} target="_blank" rel="noreferrer" className="h-12 rounded-2xl bg-[#25D366] !text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_10px_20px_-12px_rgba(37,211,102,0.9)]">
          <WhatsAppIcon className="w-[18px] h-[18px]" color="#ffffff" /> Share on WhatsApp
        </a>
        <button type="button" onClick={nativeShare} aria-label="More ways to share" className="w-12 h-12 rounded-2xl bg-white dark:bg-white/[0.06] border border-gyment-text/[0.08] text-gyment-text flex items-center justify-center cursor-pointer">
          <Share2 className="w-[18px] h-[18px]" />
        </button>
      </div>
      {h.demo && (
        <button type="button" onClick={demo} disabled={opening} className="mt-2 w-full flex items-center gap-3 rounded-2xl bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] px-4 py-3 text-left cursor-pointer disabled:opacity-70">
          <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary-dark dark:text-primary flex items-center justify-center">{opening ? <Loader2 className="w-5 h-5 animate-spin" /> : <MonitorPlay className="w-5 h-5" />}</span>
          <span className="flex-1">
            <span className="block text-[14px] font-semibold text-gyment-text">Show the demo</span>
            <span className="block text-[12px] text-gyment-muted">Open a sample gym to show an owner</span>
          </span>
          <ChevronRight className="w-4 h-4 text-gyment-muted" />
        </button>
      )}
    </section>
  );
}

function Attention({ h }: { h: DealerHome }) {
  return (
    <section>
      <div className="flex items-center justify-between px-1 mb-2">
        <h2 className="m-0 text-[15px] font-semibold text-gyment-text">Worth a call today</h2>
        <Link href="/dealer/gyms" className="text-[12.5px] font-semibold text-primary">All gyms</Link>
      </div>
      <div className="rounded-[22px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] divide-y divide-gyment-text/[0.06]">
        {h.attention.map((g) => (
          <div key={g.gymId} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold text-gyment-text truncate">{g.name}</div>
              <div className="text-[12px] text-gyment-muted">
                {g.state === 'trial' && g.endsOn ? `Trial ends ${fmtDay(g.endsOn)} — help them choose a plan` : 'Payment is due — a reminder helps'}
              </div>
            </div>
            {g.ownerPhone && (
              <a href={`https://wa.me/91${g.ownerPhone.slice(-10)}?text=${encodeURIComponent(`Hi ${g.ownerName ?? ''}, this is about your Gyment app for ${g.name}.`)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${g.name}`} className="w-10 h-10 rounded-full bg-[#25D366]/12 flex items-center justify-center">
                <WhatsAppIcon className="w-4 h-4" color="#25D366" />
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Recent({ h }: { h: DealerHome }) {
  return (
    <section>
      <div className="flex items-center justify-between px-1 mb-2">
        <h2 className="m-0 text-[15px] font-semibold text-gyment-text">Latest earnings</h2>
        <Link href="/dealer/earnings" className="text-[12.5px] font-semibold text-primary inline-flex items-center gap-0.5">All <ChevronRight className="w-3.5 h-3.5" /></Link>
      </div>
      {h.recent.length === 0 ? (
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#eefaf3] to-[#d6f1e1] dark:from-[#16241c] dark:to-[#0f1712] p-5 flex items-center gap-4">
          <motion.div aria-hidden className="relative w-20 h-20 shrink-0" animate={{ y: [0, -5, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
            <Image src="/partner/partner-hero.avif" alt="" fill sizes="80px" className="object-cover rounded-full [mask-image:radial-gradient(circle,#000_55%,transparent_72%)]" />
          </motion.div>
          <div className="min-w-0">
            <p className="m-0 text-[15px] font-semibold text-gyment-text">Your first earning is one gym away</p>
            <p className="m-0 mt-1 text-[12.5px] text-gyment-muted">When a gym you bring pays, your share shows up here.</p>
          </div>
        </div>
      ) : (
        <div className="rounded-[22px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] divide-y divide-gyment-text/[0.06]">
          {h.recent.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-9 h-9 rounded-xl bg-[#2fae68]/10 text-[#1f8954] flex items-center justify-center"><Wallet className="w-4 h-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-gyment-text truncate">{c.gymName}</div>
                <div className="text-[12px] text-gyment-muted">{c.kind === 'BONUS' ? 'First-payment bonus' : `${c.rate}% of ${inr(c.baseAmount)}`} · {fmtDay(c.createdAt)}</div>
              </div>
              <div className="text-right">
                <div className={`text-[14px] font-bold tabular-nums ${c.amount < 0 ? 'text-red-600' : 'text-gyment-text'}`}>{c.amount < 0 ? '−' : '+'}{inr(Math.abs(c.amount))}</div>
                <div className={`text-[11px] font-semibold ${COMMISSION_LOOK[c.status].cls}`}>{COMMISSION_LOOK[c.status].label}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function HomeSkeleton() {
  const bone = 'bg-gyment-text/[0.06]';
  return (
    <div className="space-y-4 animate-pulse" aria-busy aria-label="Loading">
      <div className={`h-8 w-2/3 rounded-xl ${bone}`} />
      <div className={`h-44 rounded-[24px] ${bone}`} />
      <div className={`h-24 rounded-[22px] ${bone}`} />
      <div className={`h-48 rounded-[22px] ${bone}`} />
    </div>
  );
}

