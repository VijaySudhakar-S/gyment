'use client';

import { useRestricted } from '@/hooks/useRestricted';
import { ProfileSkeleton } from '@/components/gym-admin/shared/Skeletons';
import React, { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { CalendarCheck, CreditCard, FileText, History, ReceiptText, RefreshCw, Smartphone, TrendingUp, UserX } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { EmptyState, PillButton } from '@/components/gym-admin/shared/list/ListKit';
import { ConfirmDialog } from '@/components/gym-admin/shared/list/ConfirmDialog';
import { ProfileOverview } from '@/components/gym-admin/member-profile/ProfileOverview';
import { CheckInLog } from '@/components/gym-admin/member-profile/CheckInLog';
import { VisitCalendar } from '@/components/gym-admin/member-profile/VisitCalendar';
import { PeriodsList } from '@/components/gym-admin/member-profile/PeriodsList';
import { DetailsPanel, HistoryList, PaymentsList } from '@/components/gym-admin/member-profile/ActivityLists';
import { ProgressPanel } from '@/components/gym-admin/member-profile/ProgressPanel';
import { AddDaysModal, FreezeModal, HealthModal, MeasurementModal, TrainerModal } from '@/components/gym-admin/member-profile/MemberToolModals';
import { ChangePlanModal } from '@/components/gym-admin/member-profile/ChangePlanModal';
import { RenewModal } from '@/components/gym-admin/member-profile/RenewModal';
import { CollectModal } from '@/components/gym-admin/member-profile/CollectModal';
import { EditMemberModal } from '@/components/gym-admin/members/EditMemberModal';
import { MemberWorkoutsCard } from '@/components/gym-admin/members/MemberAppAndWorkouts';
import { MemberAppCard } from '@/components/gym-admin/members/MemberAppCard';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useApi } from '@/hooks/useApi';
import { usePermissions } from '@/hooks/usePermissions';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { membershipPlansApi } from '@/lib/api/gymadmin/membershipPlans.api';
import { trainersApi } from '@/lib/api/gymadmin/trainers.api';
import type { MemberAction, MemberPeriod } from '@/types/memberships';
import type { MemberModalKey, ProfileTab } from '@/types/membershipsUi';

type Confirm = { kind: 'cancel'; period: MemberPeriod } | { kind: 'toggle' } | { kind: 'delete' } | null;

export default function MemberProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { message } = App.useApp();
  const { hasFeature } = useGymAdmin();
  const perm = usePermissions();
  const canAssignTrainer = hasFeature('trainer_workouts');
  const showApp = hasFeature('member_app') || hasFeature('trainer_workouts');
  const r = useRestricted();
  const can = { checkIn: hasFeature('attendance_front_desk') && perm.can('checkin'), qr: hasFeature('attendance_qr'), membership: hasFeature('membership_management'), payments: hasFeature('payments') && perm.can('payments.collect') };

  const profile = useApi(() => membersApi.getProfile(id), [id]);
  const plans = useApi(() => membershipPlansApi.planOptions(), []);
  const trainers = useApi(() => (canAssignTrainer ? trainersApi.getTrainers() : Promise.resolve({ status: true, data: [] })), [canAssignTrainer]);

  const [tab, setTab] = useState<ProfileTab>('membership');
  const [renewOpen, setRenewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [collectFor, setCollectFor] = useState<MemberPeriod | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [tool, setTool] = useState<MemberModalKey>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { modal } = App.useApp();

  const m = profile.data;
  const reload = () => profile.reload();
  // Header "Collect": the oldest period that still has money due
  const firstDue = m ? [...m.periods].reverse().find((p) => p.balance > 0) ?? null : null;

  /** Runs an action; modals get the error thrown back so they can show it inline. */
  const act = async (payload: MemberAction) => {
    const r = await membersApi.act(id, payload);
    if (r.status) {
      message.success(r.message || 'Done');
      reload();
    }
    return !!r.status;
  };
  /** Same, for one-click buttons: errors become a toast. */
  const quick = async (key: string, payload: MemberAction) => {
    setBusy(key);
    try {
      await act(payload);
    } catch (e) {
      message.error((e as Error).message || 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };
  const onDay = (day: string, on: boolean) => {
    const label = new Date(`${day}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    modal.confirm({
      title: on ? `Remove the check-in on ${label}?` : `Add a check-in for ${label}?`,
      content: on ? 'Use this if it was marked by mistake.' : 'Use this when the member came in but wasn’t marked.',
      okText: on ? 'Remove' : 'Add check-in',
      okButtonProps: on ? { danger: true } : undefined,
      centered: true,
      onOk: () => quick('day', { action: on ? 'remove_checkin' : 'checkin', day }),
    });
  };

  const runConfirm = async () => {
    if (!m || !confirm) return;
    try {
      if (confirm.kind === 'cancel') {
        const r = await membersApi.cancelPeriod(m.id, confirm.period.id);
        message.success(r.message || 'Cancelled');
        reload();
      } else if (confirm.kind === 'toggle') {
        const r = await membersApi.updateMember(m.id, { status: m.state === 'inactive' ? 'ACTIVE' : 'INACTIVE' });
        message.success(r.message || 'Updated');
        reload();
      } else {
        const r = await membersApi.deleteMember(m.id);
        message.success(r.message || 'Deleted');
        router.push('/members');
      }
    } catch (e) {
      message.error((e as Error).message || 'Something went wrong');
      throw e;
    }
  };

  return (
    <>
      <GymAdminTopbar title="Member profile" subtitle="Plan, payments, visits and app access in one place." />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        {profile.loading && !m ? (
          <motion.div variants={dashItem}>
            <ProfileSkeleton />
          </motion.div>
        ) : !m ? (
          <motion.section variants={dashItem} className="g-card">
            <EmptyState
              icon={profile.error?.message?.includes('not found') ? UserX : RefreshCw}
              title={profile.error?.message?.includes('not found') ? 'Member not found' : 'Couldn’t load this member'}
              body={profile.error?.message ?? ''}
              action={<PillButton onClick={() => router.push('/members')} icon={RefreshCw} variant="ghost">Back to members</PillButton>}
            />
          </motion.section>
        ) : (
          <>
            <motion.section variants={dashItem} className="g-card p-5 sm:p-7">
              <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-6 xl:gap-8 items-start">
                <ProfileOverview
                  member={m}
                  canDelete
                  canAssignTrainer={canAssignTrainer}
                  can={can}
                  busy={busy}
                  onCheckIn={() => quick('checkin', { action: 'checkin' })}
                  onUndoCheckIn={() => quick('undo', { action: 'remove_checkin' })}
                  onOpen={(k) => (k === 'plan' || k === 'freeze' || k === 'days') ? r.lock('members.manage', 'Changing plans, freezing and free days', () => setTool(k))() : setTool(k)}
                  onEndFreeze={r.lock('members.manage', 'Ending a freeze', () => quick('unfreeze', { action: 'end_freeze' }))}
                  onRenew={() => setRenewOpen(true)}
                  onCollect={() => setCollectFor(firstDue)}
                  onEdit={() => setEditOpen(true)}
                  onToggleActive={() => setConfirm({ kind: 'toggle' })}
                  onDelete={r.lock('members.delete', 'Deleting members', () => setConfirm({ kind: 'delete' }))}
                />
                <div className="xl:border-l xl:pl-8 border-gyment-text/[0.06]">
                  <VisitCalendar member={m} onDay={can.checkIn ? onDay : undefined} />
                </div>
              </div>
            </motion.section>

            <div className="grid grid-cols-1 gap-4 items-start">

              <motion.section variants={dashItem} className="g-card p-5 sm:p-6 min-w-0">
                <ProfileTabs
                  value={tab}
                  onChange={setTab}
                  tabs={[
                    { value: 'membership', label: 'Plans & dues', icon: CreditCard },
                    { value: 'payments', label: 'Receipts', icon: ReceiptText },
                    { value: 'visits', label: 'Check-in log', icon: CalendarCheck },
                    { value: 'progress', label: 'Progress', icon: TrendingUp },
                    { value: 'details', label: 'Details & notes', icon: FileText },
                    { value: 'history', label: 'History', icon: History },
                    ...(showApp ? [{ value: 'app' as const, label: 'App & workouts', icon: Smartphone }] : []),
                  ]}
                />
                {tab === 'membership' && <PeriodsList periods={m.periods} onCollect={can.payments ? setCollectFor : undefined} onCancel={r.lock('members.manage', 'Cancelling a period', (p: Parameters<NonNullable<React.ComponentProps<typeof PeriodsList>['onCancel']>>[0]) => setConfirm({ kind: 'cancel', period: p }))} />}
                {tab === 'payments' && <PaymentsList member={m} />}
                {tab === 'visits' && <CheckInLog memberId={m.id} />}
                {tab === 'progress' && <ProgressPanel member={m} act={act} onAdd={() => setTool('measure')} />}
                {tab === 'details' && <DetailsPanel member={m} act={act} onEditHealth={() => setTool('health')} />}
                {tab === 'history' && <HistoryList member={m} />}
                {tab === 'app' && (
                  <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4 pt-2">
                    <MemberAppCard memberId={m.id} member={{ name: m.name, phone: m.phone }} />
                    <MemberWorkoutsCard memberId={m.id} member={{ name: m.name, phone: m.phone, gymName: m.gymName }} />
                  </div>
                )}
              </motion.section>
            </div>
          </>
        )}
      </motion.main>

      <RenewModal open={renewOpen} member={m ?? null} plans={plans.data ?? []} onClose={() => setRenewOpen(false)} onDone={reload} />
      <FreezeModal open={tool === 'freeze'} member={m ?? null} onClose={() => setTool(null)} act={act} />
      <AddDaysModal open={tool === 'days'} member={m ?? null} onClose={() => setTool(null)} act={act} />
      <ChangePlanModal open={tool === 'plan'} member={m ?? null} plans={plans.data ?? []} onClose={() => setTool(null)} act={act} />
      <TrainerModal open={tool === 'trainer'} member={m ?? null} trainers={trainers.data ?? []} onClose={() => setTool(null)} act={act} />
      <HealthModal open={tool === 'health'} member={m ?? null} onClose={() => setTool(null)} act={act} />
      <MeasurementModal open={tool === 'measure'} member={m ?? null} onClose={() => setTool(null)} act={act} />
      <CollectModal open={!!collectFor} memberId={id} period={collectFor} onClose={() => setCollectFor(null)} onDone={reload} />
      <EditMemberModal
        open={editOpen}
        member={
          m
            ? { id: m.id, name: m.name, phone: m.phone, email: m.email, gender: m.gender, dateOfBirth: m.dateOfBirth, address: m.address, notes: m.notes, emergencyName: m.emergencyName, emergencyPhone: m.emergencyPhone, trainerId: m.trainer?.id ?? null }
            : null
        }
        trainers={trainers.data ?? []}
        canAssignTrainer={canAssignTrainer}
        onClose={() => setEditOpen(false)}
        onSaved={reload}
      />
      <ConfirmDialog
        open={!!confirm}
        danger={confirm?.kind !== 'toggle' || m?.state !== 'inactive'}
        title={
          confirm?.kind === 'cancel'
            ? `Cancel the ${confirm.period.plan.name} period?`
            : confirm?.kind === 'delete'
              ? `Delete ${m?.name}?`
              : m?.state === 'inactive'
                ? `Mark ${m?.name} active?`
                : `Mark ${m?.name} inactive?`
        }
        body={
          confirm?.kind === 'cancel'
            ? 'Nothing has been paid on it, so it can be cancelled. Its due amount is cleared and it stays in the history as cancelled.'
            : confirm?.kind === 'delete'
              ? 'Their profile, plans and visits are removed for good. If they have any payments, this is blocked — mark them inactive instead.'
              : m?.state === 'inactive'
                ? 'They’ll show in active lists again and can check in.'
                : 'They’ll be hidden from active lists and can’t check in. Plans, payments and history stay.'
        }
        confirmLabel={confirm?.kind === 'cancel' ? 'Cancel period' : confirm?.kind === 'delete' ? 'Delete member' : m?.state === 'inactive' ? 'Mark active' : 'Mark inactive'}
        onClose={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </>
  );
}

/** Member profile sections: clear green pill for the open tab, icons, scrolls sideways on phones. */
function ProfileTabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; icon: React.ElementType }[] }) {
  return (
    <div className="-mx-5 sm:-mx-6 px-5 sm:px-6 mb-5 overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_right,#000_88%,transparent)] lg:[mask-image:none]">
      <div role="tablist" aria-label="Member sections" className="flex min-w-full w-max gap-1 p-1.5 rounded-2xl bg-gyment-text/[0.04] dark:bg-white/[0.04] border border-gyment-text/[0.06]">
        {tabs.map((t) => {
          const on = t.value === value;
          const Icon = t.icon;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(t.value)}
              className={`relative shrink-0 lg:flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-[13.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${on ? 'text-white' : 'text-gyment-muted hover:text-gyment-text hover:bg-white/70 dark:hover:bg-white/[0.06]'}`}
            >
              {on && <motion.span layoutId="member-profile-tab" transition={{ type: 'spring', stiffness: 450, damping: 36 }} className="absolute inset-0 rounded-xl bg-primary shadow-[0_8px_18px_-8px_rgba(31,137,84,0.85)]" />}
              <Icon className="relative w-4 h-4" />
              <span className="relative">{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
