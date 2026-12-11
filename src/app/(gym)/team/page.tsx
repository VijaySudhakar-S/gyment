'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ClipboardList, Crown, Dumbbell, Headset, UserPlus, UsersRound } from 'lucide-react';
import { TemplatesBoard } from '@/components/trainer/TemplatesBoard';
import { adminTemplatesApi } from '@/lib/api/gymadmin/templates.api';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { PillButton } from '@/components/gym-admin/shared/list/ListKit';
import { TeamAllView } from '@/components/gym-admin/team/TeamAllView';
import { StaffView } from '@/components/gym-admin/team/StaffView';
import { TrainersView } from '@/components/gym-admin/team/TrainersView';
import { AddToTeamSheet, type TeamRole } from '@/components/gym-admin/team/AddToTeamSheet';
import { useGymAdmin } from '@/context/GymAdminContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useRestricted } from '@/hooks/useRestricted';
import type { StaffRoleKey } from '@/types/team';

type Tab = 'all' | 'trainers' | 'front_desk' | 'admins' | 'templates';
const TABS: Tab[] = ['all', 'trainers', 'front_desk', 'admins', 'templates'];

/** Team: everyone who signs in to the gym — admins & front desk (Staff) and Trainers. */
export default function TeamPage() {
  const router = useRouter();
  const { hasFeature, planLoaded } = useGymAdmin();
  const perm = usePermissions();
  const r = useRestricted();
  const owner = perm.isOwner;
  const trainersOn = !planLoaded || hasFeature('trainers');
  const seeTrainers = trainersOn && (owner || perm.can('trainers.view'));
  const tabs: { key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    ...(owner ? [{ key: 'all' as const, label: 'All', icon: UsersRound }] : []),
    ...(seeTrainers ? [{ key: 'trainers' as const, label: 'Trainers', icon: Dumbbell }] : []),
    ...(owner ? [{ key: 'front_desk' as const, label: 'Front desk', icon: Headset }, { key: 'admins' as const, label: 'Admins', icon: Crown }] : []),
    ...(owner && (!planLoaded || hasFeature('trainer_workouts')) ? [{ key: 'templates' as const, label: 'Workout templates', icon: ClipboardList }] : []),
  ];

  const [picked, setPicked] = useState<Tab | null>(null);
  const tab: Tab | undefined = tabs.find((t) => t.key === picked)?.key ?? tabs[0]?.key;
  const [sheet, setSheet] = useState(false);
  const [staffReq, setStaffReq] = useState<{ n: number; role: StaffRoleKey } | null>(null);
  const [trainerReq, setTrainerReq] = useState<{ n: number } | null>(null);

  // open the tab named in ?tab= (after mount, so server and client render the same)
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    const want = (t === 'staff' ? 'all' : t) as Tab;
    if (!TABS.includes(want)) return;
    const h = setTimeout(() => setPicked(want), 0);
    return () => clearTimeout(h);
  }, []);

  const go = (t: Tab) => {
    setStaffReq(null);
    setTrainerReq(null);
    setPicked(t);
    router.replace(`/team?tab=${t}`, { scroll: false });
  };
  const pick = (role: TeamRole) => {
    setSheet(false);
    if (role === 'TRAINER') {
      go('trainers');
      setTrainerReq({ n: Date.now() });
    } else {
      go(role === 'GYM_ADMIN' ? 'admins' : 'front_desk');
      setStaffReq({ n: Date.now(), role });
    }
  };
  const add = r.lock('owner', 'Adding team members', () => setSheet(true));

  return (
    <>
      <GymAdminTopbar
        title="Team"
        subtitle="Everyone who signs in to your gym — trainers, front desk and admins."
        fab={[{ icon: UserPlus, label: 'Add to team', onClick: add }]}
        actions={
          <PillButton onClick={add} icon={UserPlus}>
            Add to team
          </PillButton>
        }
      />
      <main className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        {tabs.length > 1 && (
          <nav aria-label="Team sections" className="w-fit max-w-full flex gap-1 overflow-x-auto [scrollbar-width:none] g-card p-1.5 !rounded-2xl">
            {tabs.map((t) => {
              const on = tab === t.key;
              return (
                <button key={t.key} type="button" onClick={() => go(t.key)} aria-current={on ? 'page' : undefined} className={`relative shrink-0 flex items-center gap-2 h-10 px-4 rounded-xl text-[13.5px] font-medium cursor-pointer transition-colors ${on ? 'text-primary-dark dark:text-primary' : 'text-gyment-muted hover:text-gyment-text'}`}>
                  {on && <motion.span layoutId="team-tab" transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-xl bg-primary/10" />}
                  <t.icon className="relative w-4 h-4" />
                  <span className="relative whitespace-nowrap">{t.label}</span>
                </button>
              );
            })}
          </nav>
        )}
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          {tab === 'all' && <TeamAllView onAdd={add} />}
          {tab === 'trainers' && <TrainersView addReq={trainerReq} />}
          {tab === 'front_desk' && <StaffView addReq={staffReq} role="RECEPTIONIST" />}
          {tab === 'admins' && <StaffView addReq={staffReq} role="GYM_ADMIN" />}
          {tab === 'templates' && <TemplatesBoard api={adminTemplatesApi} inline />}
          {!tab && perm.ready && <p className="m-0 g-card p-8 text-center text-[14px] text-gyment-muted">Trainers aren’t included in your gym’s plan.</p>}
        </motion.div>
      </main>
      <AddToTeamSheet open={sheet} trainers={trainersOn} onClose={() => setSheet(false)} onPick={pick} />
    </>
  );
}
