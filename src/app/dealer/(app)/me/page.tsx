'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { App } from 'antd';
import { AlertCircle, BadgeIndianRupee, ChevronRight, KeyRound, LogOut } from 'lucide-react';
import { Empty, Rise, Stagger, fmtDay } from '@/components/member/MemberKit';
import { PinField } from '@/components/member/PinField';
import { MintBanner, dealerSignOut, useDealer } from '@/components/dealer/DealerShell';
import { dealerApi } from '@/lib/api/dealer/dealer.api';
import type { DealerProfile } from '@/types/dealer';

const input = 'w-full h-11 px-3.5 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[14.5px] text-gyment-text outline-none focus:border-primary';

/** Partner profile: payout details (UPI, PAN), contact, change PIN, sign out. */
export default function DealerMePage() {
  const { message } = App.useApp();
  const { reload } = useDealer();
  const [p, setP] = useState<DealerProfile | null>(null);
  const [form, setForm] = useState({ upiId: '', pan: '', email: '', area: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);

  useEffect(() => {
    dealerApi
      .profile()
      .then((x) => {
        setP(x);
        setForm({ upiId: x.upiId ?? '', pan: x.pan ?? '', email: x.email ?? '', area: x.area ?? '' });
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  if (error) return <Empty icon={AlertCircle} title="Couldn’t load your profile" hint={error} />;
  if (!p) return <div className="space-y-3 animate-pulse"><div className="h-40 rounded-[24px] bg-gyment-text/[0.05]" /><div className="h-56 rounded-[22px] bg-gyment-text/[0.05]" /></div>;

  const dirty = form.upiId !== (p.upiId ?? '') || form.pan !== (p.pan ?? '') || form.email !== (p.email ?? '') || form.area !== (p.area ?? '');
  const save = async () => {
    setSaving(true);
    try {
      const x = await dealerApi.updateProfile(form);
      setP(x);
      message.success('Saved');
      void reload();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stagger className="space-y-4">
      <Rise>
        <MintBanner className="text-center !pt-6">
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} className="mx-auto w-20 h-20 rounded-full p-1 bg-gradient-to-br from-[#2fae68] to-[#1f8954]">
            <span className="w-full h-full rounded-full bg-white dark:bg-[#151b18] flex items-center justify-center text-[30px] font-extrabold text-[#1f8954]">{p.name.charAt(0).toUpperCase()}</span>
          </motion.div>
          <h1 className="m-0 mt-3 text-[22px] font-extrabold tracking-[-0.02em] text-[#14532d] dark:text-white">{p.name}</h1>
          <div className="mt-2 flex justify-center flex-wrap gap-1.5">
            <span className="h-7 px-2.5 rounded-full bg-white/80 dark:bg-white/10 font-mono text-[12px] font-bold text-[#1f8954] inline-flex items-center">{p.code}</span>
            <span className="h-7 px-2.5 rounded-full bg-white/80 dark:bg-white/10 text-[12px] font-semibold text-gyment-text inline-flex items-center">{p.phone}</span>
          </div>
          <p className="m-0 mt-2 text-[12px] text-gyment-muted">{p.city} · Partner since {fmtDay(p.joinedOn, { month: 'long', year: 'numeric' })}</p>
        </MintBanner>
      </Rise>

      <Rise>
        <section className="rounded-[22px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#2fae68]/10 text-[#1f8954] flex items-center justify-center"><BadgeIndianRupee className="w-4 h-4" /></span>
            <div>
              <div className="text-[14.5px] font-semibold text-gyment-text">How you get paid</div>
              <div className="text-[12px] text-gyment-muted">We send your money to this UPI ID.</div>
            </div>
          </div>
          <label className="block"><span className="text-[12.5px] text-gyment-muted">UPI ID</span><input className={`${input} mt-1`} placeholder="yourname@okaxis" value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value.trim() })} /></label>
          <label className="block"><span className="text-[12.5px] text-gyment-muted">PAN (needed for tax once you earn more)</span><input className={`${input} mt-1 uppercase`} maxLength={10} placeholder="ABCDE1234F" value={form.pan} onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="text-[12.5px] text-gyment-muted">Email (optional)</span><input className={`${input} mt-1`} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="block"><span className="text-[12.5px] text-gyment-muted">Area</span><input className={`${input} mt-1`} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} /></label>
          </div>
          <button type="button" disabled={!dirty || saving} onClick={save} className="w-full h-11 rounded-xl bg-primary text-white text-[14px] font-semibold cursor-pointer disabled:opacity-40">Save</button>
        </section>
      </Rise>

      <Rise>
        <div className="rounded-[22px] bg-white dark:bg-white/[0.05] border border-gyment-text/[0.06] overflow-hidden">
          <button type="button" onClick={() => setPinOpen((v) => !v)} className="w-full flex items-center gap-3 px-4 h-14 text-left cursor-pointer">
            <span className="w-9 h-9 rounded-xl bg-gyment-text/[0.05] flex items-center justify-center"><KeyRound className="w-4 h-4 text-gyment-text" /></span>
            <span className="flex-1 text-[14.5px] font-medium text-gyment-text">Change PIN</span>
            <ChevronRight className={`w-4 h-4 text-gyment-muted transition-transform ${pinOpen ? 'rotate-90' : ''}`} />
          </button>
          <AnimatePresence initial={false}>{pinOpen && <ChangePin onDone={() => setPinOpen(false)} />}</AnimatePresence>
        </div>
      </Rise>

      <Rise>
        <button type="button" onClick={dealerSignOut} className="w-full h-12 rounded-2xl text-[14.5px] font-semibold text-red-600 hover:bg-red-500/[0.06] inline-flex items-center justify-center gap-2 cursor-pointer">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </Rise>
    </Stagger>
  );
}

function ChangePin({ onDone }: { onDone: () => void }) {
  const { message } = App.useApp();
  const [cur, setCur] = useState('');
  const [pin, setPin] = useState('');
  const [conf, setConf] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await dealerApi.changePin({ currentPin: cur, pin, confirmPin: conf });
      message.success('PIN changed');
      onDone();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div className="px-4 pb-4 space-y-3 border-t border-gyment-text/[0.06] pt-3">
        <PinField label="Current PIN" value={cur} onChange={setCur} />
        <PinField label="New PIN" value={pin} onChange={setPin} />
        <PinField label="New PIN again" value={conf} onChange={setConf} />
        <button type="button" disabled={busy || cur.length !== 6 || pin.length !== 6 || conf.length !== 6} onClick={save} className="w-full h-11 rounded-xl bg-primary text-white text-[14px] font-semibold cursor-pointer disabled:opacity-40">Change PIN</button>
      </div>
    </motion.div>
  );
}
