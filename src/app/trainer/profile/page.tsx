'use client';

import { useMyGyms } from '@/hooks/useMyGyms';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { App } from 'antd';
import { Check, ChevronRight, Download, LayoutDashboard, KeyRound, Loader2, LogOut, Moon, Sun, X } from 'lucide-react';
import { trainerApi } from '@/lib/api/trainer/trainer.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { useTrainer } from '@/context/TrainerContext';
import { useTheme } from '@/context/ThemeContext';
import { useInstallApp } from '@/hooks/useInstallApp';
import { motion } from 'framer-motion';
import { AnimatedTitle, Avatar, Card, Rise, Section, Stagger, btnPrimary, field } from '@/components/trainer/TrainerKit';

export default function TrainerProfilePage() {
  const router = useRouter();
  const { me } = useTrainer();
  const { isDark, toggleTheme } = useTheme();
  const app = useInstallApp();
  const { message } = App.useApp();
  if (!me) return null;
  const t = me.trainer;
  const f = me.features;

  const included = [
    { on: true, label: 'Today’s floor & member lookup' },
    { on: f.workouts, label: 'My members, workout plans & templates' },
    { on: f.progress, label: 'Body measurements & progress' },
    { on: f.logging, label: 'See what members logged' },
    { on: f.streaks, label: 'Check-in streaks' },
    { on: f.leaderboard, label: 'Top members this month' },
    { on: me.can.checkIn, label: 'Check in my members' },
    { on: me.can.editHealth, label: 'Edit health notes' },
  ];

  const install = async () => {
    if (app.canPrompt) {
      const ok = await app.install();
      if (ok) message.success('Installed — find GYMENT on your home screen.');
    } else message.info('In Safari: tap Share, then “Add to Home Screen”.');
  };

  return (
    <Stagger className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-6 lg:items-start">
      <div className="relative pt-2 pb-1 flex flex-col items-center text-center lg:sticky lg:top-24 lg:g-card lg:!rounded-[26px] lg:px-6 lg:py-8 lg:overflow-hidden">
        <motion.div aria-hidden className="absolute top-0 w-44 h-44 rounded-full bg-primary/15 blur-3xl" animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} />
        <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} className="relative rounded-[26px] p-1 bg-white/70 dark:bg-white/10 shadow-[0_12px_30px_-16px_rgba(31,137,84,0.6)]">
          <Avatar name={t.name} size={84} />
        </motion.div>
        <h1 className="relative m-0 mt-3 text-[24px] font-bold tracking-[-0.03em] text-gyment-text"><AnimatedTitle text={t.name} delay={0.1} /></h1>
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="relative m-0 text-[13.5px] text-gyment-muted">
          {[t.specialization, me.gym.name].filter(Boolean).join(' · ')}
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="relative mt-3 flex flex-wrap justify-center gap-2">
          {t.phone && <span className="h-8 px-3 rounded-full bg-gyment-text/[0.05] text-[12.5px] text-gyment-text inline-flex items-center tabular-nums">{t.phone}</span>}
          {t.email && <span className="h-8 px-3 rounded-full bg-gyment-text/[0.05] text-[12.5px] text-gyment-text inline-flex items-center max-w-full truncate">{t.email}</span>}
          {f.workouts && <span className="h-8 px-3 rounded-full bg-primary/12 text-[12.5px] font-semibold text-primary-dark dark:text-primary inline-flex items-center">{t.assignedMembers} member{t.assignedMembers === 1 ? '' : 's'} assigned</span>}
        </motion.div>
      </div>

      <div className="space-y-5">
      <Section title="Your trainer app">
        <ul className="m-0 p-4 list-none space-y-2.5">
          {included.map((x) => (
            <li key={x.label} className={`flex items-center gap-3 text-[14px] ${x.on ? 'text-gyment-text' : 'text-gyment-muted'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center ${x.on ? 'bg-primary/12 text-primary' : 'bg-gyment-text/[0.05]'}`}>{x.on ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}</span>
              {x.label}
            </li>
          ))}
          <li className="pt-1 text-[12.5px] text-gyment-muted">Set by your gym’s {me.planName} plan and the gym owner. Ask them if you need more.</li>
        </ul>
      </Section>

      <SwitchGym />

      <Rise>
        <Card className="divide-y divide-gyment-border">
          {me.asAdmin && <Row icon={LayoutDashboard} label="Back to gym dashboard" onClick={() => router.push('/dashboard')} />}
          {!app.installed && (app.canPrompt || app.isIos) && <Row icon={Download} label="Install app on this phone" onClick={install} />}
          <Row icon={isDark ? Sun : Moon} label={isDark ? 'Light mode' : 'Dark mode'} onClick={toggleTheme} />
          <Row
            icon={LogOut}
            label="Sign out"
            danger
            onClick={() => {
              tokenStorage.clearSession();
              router.replace('/login');
            }}
          />
        </Card>
      </Rise>

      <PasswordForm />
      </div>
    </Stagger>
  );
}

function Row({ icon: Icon, label, onClick, danger }: { icon: React.ComponentType<{ className?: string }>; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`w-full flex items-center gap-3 px-4 h-14 text-[14.5px] font-medium cursor-pointer active:bg-gyment-text/[0.04] ${danger ? 'text-red-600' : 'text-gyment-text'}`}>
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${danger ? 'bg-red-500/10' : 'bg-gyment-text/[0.05]'}`}><Icon className="w-4.5 h-4.5" /></span>
      <span className="flex-1 text-left">{label}</span>
      {!danger && <ChevronRight className="w-4 h-4 text-gyment-muted" />}
    </button>
  );
}

function PasswordForm() {
  const { message } = App.useApp();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.newPassword !== f.confirmPassword) return void message.warning('The new passwords don’t match.');
    setSaving(true);
    try {
      await trainerApi.changePassword(f);
      message.success('Password changed.');
      setF({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      message.error((err as Error)?.message || 'Could not change the password.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Section title="Change password" action={<KeyRound className="w-4.5 h-4.5 text-gyment-muted" />}>
      <form onSubmit={save} className="p-4 space-y-2.5">
        <input type="password" autoComplete="current-password" className={field} placeholder="Current password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} />
        <input type="password" autoComplete="new-password" className={field} placeholder="New password (8+ characters, a letter and a number)" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} />
        <input type="password" autoComplete="new-password" className={field} placeholder="Confirm new password" value={f.confirmPassword} onChange={(e) => setF({ ...f, confirmPassword: e.target.value })} />
        <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} disabled={saving || !f.currentPassword || !f.newPassword || !f.confirmPassword}>{saving ? 'Saving…' : 'Change password'}</button>
      </form>
    </Section>
  );
}

/** A trainer who works at more than one gym switches here (same login). */
function SwitchGym() {
  const { gyms, switching, error, open } = useMyGyms();
  if (gyms.length < 2) return null;
  return (
    <Section title="Your gyms">
      <div className="divide-y divide-gyment-border">
        {gyms.map((g) => (
          <button
            key={g.gymId}
            type="button"
            disabled={!g.canOpen || !!switching}
            onClick={() => open(g)}
            className={`w-full flex items-center gap-3 px-4 h-16 text-left ${g.current ? 'bg-primary/[0.06]' : g.canOpen ? 'cursor-pointer active:bg-gyment-text/[0.04]' : 'opacity-50'}`}
          >
            <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-[15px] font-bold text-white ${g.canOpen ? 'app-sidebar-surface' : 'bg-stone-400'}`}>{g.name.charAt(0).toUpperCase()}</span>
            <span className="flex-1 min-w-0">
              <span className="block text-[14.5px] font-semibold text-gyment-text truncate">{g.name}</span>
              <span className="block text-[12px] text-gyment-muted truncate">{[g.place, g.status !== 'Active' ? g.status : ''].filter(Boolean).join(' · ')}</span>
            </span>
            {switching === g.gymId ? <Loader2 className="w-4.5 h-4.5 animate-spin text-primary" /> : g.current ? <Check className="w-4.5 h-4.5 text-primary" /> : <ChevronRight className="w-4 h-4 text-gyment-muted" />}
          </button>
        ))}
      </div>
      {error && <p className="m-0 px-4 py-2 text-[12.5px] text-red-600">{error}</p>}
    </Section>
  );
}
