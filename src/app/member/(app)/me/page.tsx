'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { App } from 'antd';
import { Building2, Check, Flame, ChevronRight, Download, EyeOff, CalendarOff, Clock, HeartPulse, KeyRound, Loader2, LogOut, MapPin, Phone, Target } from 'lucide-react';
import { memberAppApi, memberSession } from '@/lib/api/member/memberApp.api';
import { useMemberApp } from '@/context/MemberAppContext';
import { useInstallApp } from '@/hooks/useInstallApp';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { Toggle } from '@/components/shared/ModalShell';
import { waTo } from '@/lib/share/workoutMessages';
import { memberSignOut } from '@/components/member/MemberShell';
import { PinField } from '@/components/member/PinField';
import { AnimatedTitle, Rise, Stagger, fmtDay } from '@/components/member/MemberKit';
import type { MemberMe } from '@/types/memberApp';

/** Me: profile, weekly goal, leaderboard privacy, change PIN, gym contact, switch gym, sign out. */
export default function MemberMePage() {
  const { message } = App.useApp();
  const { home, reload } = useMemberApp();
  const app = useInstallApp();
  const [me, setMe] = useState<MemberMe | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  useEffect(() => {
    memberAppApi.me().then(setMe).catch((e) => message.error((e as Error).message));
  }, [message]);

  const patch = async (body: { weeklyGoal?: number; hideFromLeaderboard?: boolean }) => {
    if (!me) return;
    const prev = me;
    setMe({ ...me, ...body });
    try {
      await memberAppApi.updateMe(body);
      void reload();
    } catch (e) {
      setMe(prev);
      message.error((e as Error).message);
    }
  };

  const switchTo = async (gymId: string, name: string) => {
    setSwitching(gymId);
    try {
      memberSession.save(await memberAppApi.switchGym(gymId));
      try { sessionStorage.setItem('gyment_member_switched', name); } catch { /* ignore */ }
      window.location.assign('/member');
    } catch (e) {
      message.error((e as Error).message);
      setSwitching(null);
    }
  };

  if (!me) return <div className="space-y-3 animate-pulse"><div className="h-24 rounded-[26px] bg-gyment-text/[0.06]" />{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-2xl bg-gyment-text/[0.05]" />)}</div>;

  return (
    <Stagger className="space-y-4">
      <Rise>
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#e6f7ee] via-[#d9f2e4] to-[#c9ecd8] dark:from-[#16241c] dark:via-[#121c17] dark:to-[#0f1512] dark:ring-1 dark:ring-[#2fae68]/20 px-5 pt-6 pb-5 text-center">
          <span aria-hidden className="absolute -left-14 -top-16 w-48 h-48 rounded-full bg-white/40 dark:bg-white/[0.04]" />
          <span aria-hidden className="absolute -right-12 -bottom-20 w-56 h-56 rounded-full bg-white/30 dark:bg-white/[0.03]" />
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} className="relative mx-auto w-20 h-20 rounded-full p-1 bg-gradient-to-br from-[#2fae68] to-[#1f8954] shadow-[0_14px_30px_-14px_rgba(31,137,84,0.9)]">
            <span className="w-full h-full rounded-full bg-white dark:bg-[#0d2419] text-[#1f8954] text-[30px] font-extrabold flex items-center justify-center">{me.firstName.charAt(0).toUpperCase()}</span>
          </motion.div>
          <h1 className="relative m-0 mt-3 text-[22px] font-extrabold tracking-[-0.02em] text-[#14532d] dark:text-white"><AnimatedTitle text={me.name} /></h1>
          <div className="relative mt-2 flex flex-wrap justify-center gap-1.5">
            <span className="h-7 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12px] font-semibold font-mono tracking-[0.08em] text-gyment-text inline-flex items-center">{me.memberCode}</span>
            <span className="h-7 px-3 rounded-full bg-white/80 dark:bg-white/10 text-[12px] font-semibold text-gyment-text inline-flex items-center">{me.phone}</span>
          </div>
          <div className="relative mt-2 text-[12.5px] text-gyment-muted">Member since {fmtDay(me.joinedOn, { month: 'long', year: 'numeric' })}</div>
        </div>
      </Rise>

      {(me.goal || me.healthNotes) && (
        <Rise>
          <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
            {me.goal && <Info icon={Target} label="My goal" value={me.goal} />}
            {me.healthNotes && <Info icon={HeartPulse} label="Health notes (from your gym)" value={me.healthNotes} />}
          </div>
        </Rise>
      )}

      {home?.features.streaks && (
        <Rise>
          <div className="g-card !rounded-[22px] p-4">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-gyment-text"><span className="w-7 h-7 rounded-full bg-orange-500/12 text-orange-500 flex items-center justify-center"><Flame className="w-4 h-4" /></span> Weekly goal</div>
            <div className="text-[12.5px] text-gyment-muted">How many days a week do you want to come?</div>
            <div className="mt-3 grid grid-cols-6 gap-1.5">
              {[2, 3, 4, 5, 6, 7].map((n) => {
                const on = me.weeklyGoal === n;
                return (
                  <button key={n} type="button" onClick={() => patch({ weeklyGoal: n })} className={`relative h-11 rounded-xl text-[15px] font-bold cursor-pointer transition-colors ${on ? 'text-white' : 'text-gyment-text bg-gyment-text/[0.05]'}`}>
                    {on && <motion.span layoutId="goal" className="absolute inset-0 rounded-xl bg-primary" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
                    <span className="relative">{n}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </Rise>
      )}

      <Rise>
        <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
          {home?.features.leaderboard && (
            <label className="flex items-center gap-3 px-4 h-16 cursor-pointer">
              <RowIcon icon={EyeOff} />
              <span className="flex-1">
                <span className="block text-[14.5px] font-medium text-gyment-text">Hide me from the leaderboard</span>
                <span className="block text-[12px] text-gyment-muted">You still see your own rank</span>
              </span>
              <Toggle checked={me.hideFromLeaderboard} onChange={(v) => patch({ hideFromLeaderboard: v })} label="Hide me from the leaderboard" />
            </label>
          )}
          <RowButton icon={KeyRound} label="Change PIN" onClick={() => setPinOpen((v) => !v)} />
          <AnimatePresence initial={false}>{pinOpen && <ChangePin onDone={() => setPinOpen(false)} />}</AnimatePresence>
          {!app.installed && (app.canPrompt || app.isIos) && <RowButton icon={Download} label="Install the app on this phone" onClick={() => void app.install()} />}
        </div>
      </Rise>

      {me.gyms.length > 1 && (
        <Rise>
          <div className="px-1 mb-2 text-[15px] font-semibold text-gyment-text">My gyms</div>
          <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
            {me.gyms.map((g) => (
              <button key={g.gymId} type="button" disabled={g.current || !!switching} onClick={() => switchTo(g.gymId, g.name)} className={`w-full flex items-center gap-3 px-4 h-16 text-left ${g.current ? 'bg-[#2fae68]/[0.06]' : 'cursor-pointer active:bg-gyment-text/[0.04]'}`}>
                <span className="w-10 h-10 rounded-xl app-sidebar-surface text-white font-bold flex items-center justify-center">{g.name.charAt(0).toUpperCase()}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[14.5px] font-semibold text-gyment-text truncate">{g.name}</span>
                  {g.place && <span className="block text-[12px] text-gyment-muted truncate">{g.place}</span>}
                </span>
                {switching === g.gymId ? <Loader2 className="w-4.5 h-4.5 animate-spin text-primary" /> : g.current ? <Check className="w-4.5 h-4.5 text-primary" /> : <ChevronRight className="w-4 h-4 text-gyment-muted" />}
              </button>
            ))}
          </div>
        </Rise>
      )}

      <Rise>
        <div className="px-1 mb-2 text-[15px] font-semibold text-gyment-text">{me.gym.name}</div>
        <div className="g-card !rounded-[22px] p-4 space-y-3">
          <Timings t={me.timings} />
          {me.gym.address && <div className="flex items-start gap-2 text-[13.5px] text-gyment-text"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-gyment-muted" />{me.gym.address}</div>}
          {me.gym.phone ? (
            <div className="flex gap-2">
              <a href={waTo(me.gym.phone, `Hi, this is ${me.name} (${me.memberCode}).`)} target="_blank" rel="noreferrer" className="flex-1 h-11 rounded-xl bg-[#25D366] !text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2"><WhatsAppIcon className="w-4 h-4" color="#ffffff" /> WhatsApp</a>
              <a href={`tel:${me.gym.phone}`} className="flex-1 h-11 rounded-xl bg-primary/10 !text-primary-dark dark:!text-primary text-[14px] font-semibold inline-flex items-center justify-center gap-2"><Phone className="w-4 h-4" /> Call</a>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[13px] text-gyment-muted"><Building2 className="w-4 h-4" /> Ask at the front desk.</div>
          )}
        </div>
      </Rise>

      <Rise>
        <button type="button" onClick={memberSignOut} className="w-full h-12 rounded-2xl text-[14.5px] font-semibold text-red-600 hover:bg-red-500/[0.06] inline-flex items-center justify-center gap-2 cursor-pointer">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </Rise>
    </Stagger>
  );
}

function RowIcon({ icon: Icon }: { icon: React.ElementType }) {
  return <span className="w-9 h-9 rounded-xl bg-gyment-text/[0.05] text-gyment-text flex items-center justify-center"><Icon className="w-4.5 h-4.5" /></span>;
}
function RowButton({ icon, label, onClick }: { icon: React.ElementType; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-4 h-14 text-[14.5px] font-medium text-gyment-text cursor-pointer active:bg-gyment-text/[0.04]">
      <RowIcon icon={icon} />
      <span className="flex-1 text-left">{label}</span>
      <ChevronRight className="w-4 h-4 text-gyment-muted" />
    </button>
  );
}
function Info({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span className="w-9 h-9 shrink-0 rounded-xl bg-gyment-text/[0.05] flex items-center justify-center"><Icon className="w-4.5 h-4.5 text-gyment-text" /></span>
      <div className="min-w-0">
        <div className="text-[12px] text-gyment-muted">{label}</div>
        <div className="text-[14px] text-gyment-text whitespace-pre-line">{value}</div>
      </div>
    </div>
  );
}

function ChangePin({ onDone }: { onDone: () => void }) {
  const { message } = App.useApp();
  const [cur, setCur] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    if (pin !== confirm) return setErr('The two new PINs don’t match.');
    setBusy(true);
    setErr(null);
    try {
      const r = await memberAppApi.changePin({ currentPin: cur, pin, confirmPin: confirm });
      message.success(r.gyms > 1 ? `PIN changed for your ${r.gyms} gyms` : 'PIN changed');
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div className="p-4 space-y-4">
        <PinField label="Current PIN" value={cur} onChange={setCur} />
        <PinField label="New PIN" value={pin} onChange={setPin} />
        <PinField label="New PIN again" value={confirm} onChange={setConfirm} invalid={!!err} />
        {err && <p className="m-0 text-[13px] text-red-600">{err}</p>}
        <button type="button" disabled={busy || cur.length !== 6 || pin.length !== 6 || confirm.length !== 6} onClick={save} className="w-full h-12 rounded-2xl bg-primary text-white text-[15px] font-semibold cursor-pointer disabled:opacity-50">
          {busy ? 'Saving…' : 'Change PIN'}
        </button>
      </div>
    </motion.div>
  );
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const fmtHM = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};
/** India time now: { date: YYYY-MM-DD, dow: 0–6, mins: minutes since midnight } */
function istNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, dow: DAY_NAMES.indexOf(String(parts.weekday)), mins: (Number(parts.hour) % 24) * 60 + Number(parts.minute) };
}
const toMins = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

/** Gym hours: open/closed right now, weekly off days and upcoming holidays. */
function Timings({ t }: { t: MemberMe['timings'] }) {
  const [now, setNow] = useState<ReturnType<typeof istNow> | null>(null);
  useEffect(() => {
    const tick = () => setNow(istNow());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  const holidayToday = now ? t.holidays.find((h) => h.date === now.date) : undefined;
  const offToday = now ? t.weeklyOff.includes(now.dow) : false;
  const o = toMins(t.open), c = toMins(t.close);
  const inHours = now ? (o < c ? now.mins >= o && now.mins < c : now.mins >= o || now.mins < c) : false;
  const open = now && !holidayToday && !offToday && inHours;
  const upcoming = t.holidays.filter((h) => !now || h.date > now.date).slice(0, 4);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 shrink-0 rounded-2xl bg-[#2fae68]/10 text-[#1f8954] flex items-center justify-center"><Clock className="w-5 h-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold text-gyment-text">{fmtHM(t.open)} – {fmtHM(t.close)}</div>
          <div className="text-[12.5px] text-gyment-muted">{t.weeklyOff.length ? `Closed every ${t.weeklyOff.map((d) => DAY_FULL[d]).join(', ')}` : 'Open all days'}</div>
        </div>
        {now && (
          <span className={`h-7 px-2.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 ${open ? 'bg-[#2fae68]/12 text-[#1f8954]' : 'bg-red-500/10 text-red-600'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${open ? 'bg-[#2fae68] animate-pulse' : 'bg-red-500'}`} />
            {open ? 'Open now' : 'Closed now'}
          </span>
        )}
      </div>
      {holidayToday && (
        <div className="rounded-xl bg-red-500/[0.07] px-3 py-2 text-[13px] text-red-700 dark:text-red-400 font-medium">Closed today — {holidayToday.name}</div>
      )}
      {upcoming.length > 0 && (
        <div className="rounded-2xl bg-gyment-text/[0.03] p-3">
          <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-gyment-muted"><CalendarOff className="w-3.5 h-3.5" /> Upcoming holidays</div>
          <ul className="m-0 mt-2 p-0 list-none space-y-1.5">
            {upcoming.map((h) => (
              <li key={h.date} className="flex items-center justify-between gap-3 text-[13.5px]">
                <span className="text-gyment-text truncate">{h.name}</span>
                <span className="shrink-0 text-gyment-muted tabular-nums">{fmtDay(`${h.date}T12:00:00+05:30`, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
