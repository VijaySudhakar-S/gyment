'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Dumbbell, KeyRound, Plus, Power, RefreshCw, Trash2, UsersRound } from 'lucide-react';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { ListToolbar } from '@/components/gym-admin/shared/list/ListToolbar';
import { Chip, EmptyState, ListPagination, PersonCell, PillButton, RowActions, SkeletonRows, StatusDot, rowMotion } from '@/components/gym-admin/shared/list/ListKit';
import { ConfirmDialog } from '@/components/gym-admin/shared/list/ConfirmDialog';
import { PasswordResetModal } from '@/components/gym-admin/team/PasswordResetModal';
import { StaffFormModal } from '@/components/gym-admin/staff/StaffFormModal';
import { TrainerFormModal } from '@/components/gym-admin/trainers/TrainerFormModal';
import { ACCOUNT_STATUS_META, STAFF_ROLE_META, TRAINER_STATUS_META } from '@/constants/team';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useCoachToggle } from '@/hooks/useCoachToggle';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { staffApi } from '@/lib/api/gymadmin/staff.api';
import { trainersApi } from '@/lib/api/gymadmin/trainers.api';
import { timeAgo } from '@/lib/formatters';
import type { StaffMember, TeamList, TeamRow, TrainerItem } from '@/types/team';

type StatusFilter = 'all' | 'active' | 'inactive';
type Confirm = { kind: 'toggle' | 'remove'; row: TeamRow } | null;

const GRID = 'md:grid md:grid-cols-[minmax(220px,1.6fr)_minmax(120px,0.9fr)_130px_minmax(130px,1fr)_110px_150px] md:items-center md:gap-4';
const TRAINER_TONE = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300';

/** Team → All: trainers, front desk and admins in one table. */
export function TeamAllView({ onAdd }: { onAdd: () => void }) {
  const { message } = App.useApp();
  const { openCompareModal } = useGymAdmin();
  const list = usePagedQuery<TeamList, { status: StatusFilter }>((q) => staffApi.listTeam(q), { status: 'all' });
  const [staffForm, setStaffForm] = useState<StaffMember | null>(null);
  const [trainerForm, setTrainerForm] = useState<TrainerItem | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [pwFor, setPwFor] = useState<TeamRow | null>(null);
  const coach = useCoachToggle(() => list.reload());

  const data = list.data;
  const c = data?.counts;
  const items = data?.items ?? [];
  const filtered = !!list.search || list.filters.status !== 'all';

  const doConfirm = async () => {
    if (!confirm) return;
    const { row } = confirm;
    try {
      const r =
        row.kind === 'trainer'
          ? await trainersApi.deleteTrainer(row.item.id)
          : confirm.kind === 'remove'
            ? await staffApi.removeStaff(row.item.id)
            : await staffApi.setStaffStatus(row.item.id, row.item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      message.success(r.message || 'Done');
      list.reload();
    } catch (e) {
      const x = e as { code?: string; message?: string };
      if (x.code === 'PLAN_LIMIT_REACHED') {
        message.warning(x.message);
        openCompareModal();
      } else message.error(x.message || 'Something went wrong');
      throw e;
    }
  };

  return (
    <motion.div variants={dashStagger} initial="hidden" animate="show" className="space-y-4">
      <motion.div variants={dashItem}>
        <ListToolbar
          id="team-all"
          search={list.search}
          onSearch={list.setSearch}
          searching={list.searching}
          placeholder="Search name, mobile or email"
          filter={list.filters.status}
          onFilter={(v) => list.setFilter('status', v)}
          filters={[
            { value: 'all', label: 'All', count: c?.all },
            { value: 'active', label: 'Active', count: c?.active },
            { value: 'inactive', label: 'Off', count: c?.inactive },
          ]}
          right={c && <span className="text-[12.5px] text-gyment-muted">{c.trainers} trainer{c.trainers === 1 ? '' : 's'} · {c.frontDesk} front desk · {c.admins} admin{c.admins === 1 ? '' : 's'}</span>}
        />
      </motion.div>

      <motion.section variants={dashItem} className={`g-card p-0 overflow-hidden transition-opacity ${list.loading && data ? 'opacity-60' : ''}`}>
        {list.loading && !data ? (
          <SkeletonRows />
        ) : list.error && !data ? (
          <EmptyState icon={RefreshCw} title="Couldn’t load your team" body={list.error.message} action={<PillButton onClick={list.reload} icon={RefreshCw} variant="ghost">Try again</PillButton>} />
        ) : items.length === 0 ? (
          filtered ? (
            <EmptyState icon={UsersRound} title="No one matches" body="Try a different name or clear the filters." />
          ) : (
            <EmptyState icon={UsersRound} title="Your team is empty" body="Add trainers, front-desk staff or another admin." action={<PillButton onClick={onAdd} icon={Plus}>Add to team</PillButton>} />
          )
        ) : (
          <>
            <div className={`hidden ${GRID} px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-gyment-muted border-b border-primary/10`}>
              <span>Name</span>
              <span>Role</span>
              <span>Mobile</span>
              <span>Details</span>
              <span>Status</span>
              <span className="text-right">Actions</span>
            </div>
            <ul className="m-0 p-0 list-none divide-y divide-primary/10">
              <AnimatePresence initial={false}>
                {items.map((row, i) => (
                  <motion.li key={`${row.kind}-${row.item.id}`} layout {...rowMotion} transition={{ ...rowMotion.transition, delay: Math.min(i, 10) * 0.03 }} className={`${GRID} px-4 sm:px-5 py-3.5 flex flex-col gap-3 hover:bg-primary/[0.025]`}>
                    {row.kind === 'trainer' ? (
                      <TrainerCells t={row.item} onEdit={() => setTrainerForm(row.item)} onReset={() => setPwFor(row)} onRemove={() => setConfirm({ kind: 'remove', row })} />
                    ) : (
                      <StaffCells m={row.item} onCoach={coach ? () => coach(row.item) : undefined} onEdit={() => setStaffForm(row.item)} onReset={() => setPwFor(row)} onToggle={() => setConfirm({ kind: 'toggle', row })} onRemove={() => setConfirm({ kind: 'remove', row })} />
                    )}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <ListPagination page={data!.page} pageSize={data!.pageSize} total={data!.total} noun="people" onChange={list.setPage} />
          </>
        )}
      </motion.section>

      <StaffFormModal open={!!staffForm} member={staffForm} onClose={() => setStaffForm(null)} onSaved={() => list.reload()} />
      <TrainerFormModal open={!!trainerForm} trainer={trainerForm} onClose={() => setTrainerForm(null)} onSaved={() => list.reload()} />

      <ConfirmDialog
        open={!!confirm}
        danger={confirm?.kind === 'remove' || confirm?.row.item.status === 'ACTIVE'}
        title={confirm?.kind === 'remove' ? `Remove ${confirm.row.item.name}?` : confirm?.row.item.status === 'ACTIVE' ? `Disable ${confirm?.row.item.name}’s login?` : `Enable ${confirm?.row.item.name}’s login?`}
        body={
          confirm?.kind === 'remove'
            ? confirm.row.kind === 'trainer' && confirm.row.item.assignedMembersCount > 0
              ? `Their login is removed and ${confirm.row.item.assignedMembersCount} member${confirm.row.item.assignedMembersCount === 1 ? '' : 's'} become unassigned. Tip: set them to Inactive instead if they may come back.`
              : 'They lose access to this gym straight away. You can add them again later.'
            : confirm?.row.item.status === 'ACTIVE'
              ? 'They won’t be able to sign in until you enable them again.'
              : 'They can sign in again with their existing password.'
        }
        confirmLabel={confirm?.kind === 'remove' ? 'Remove' : confirm?.row.item.status === 'ACTIVE' ? 'Disable' : 'Enable'}
        onClose={() => setConfirm(null)}
        onConfirm={doConfirm}
      />

      <PasswordResetModal
        open={!!pwFor}
        personName={pwFor?.item.name ?? ''}
        onClose={() => setPwFor(null)}
        onSubmit={async (password, confirmPassword) => {
          if (pwFor!.kind === 'trainer') await trainersApi.resetTrainerPassword(pwFor!.item.id, { password, confirmPassword });
          else await staffApi.resetStaffPassword(pwFor!.item.id, { password, confirmPassword });
        }}
      />
    </motion.div>
  );
}

function TrainerCells({ t, onEdit, onReset, onRemove }: { t: TrainerItem; onEdit: () => void; onReset: () => void; onRemove: () => void }) {
  const st = TRAINER_STATUS_META[t.status];
  return (
    <>
      <PersonCell name={t.name} sub={t.email || 'No login'} badge={t.adminCoach ? <Chip className="bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300 !h-5 !px-2 gap-1"><Crown className="w-3 h-3" /> Admin too</Chip> : !t.canLogin && t.status !== 'INACTIVE' ? <Chip className="bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300 !h-5 !px-2">Login off</Chip> : undefined} />
      <div className="flex md:flex-col md:items-start items-center gap-2 md:gap-0.5 min-w-0">
        <Chip className={TRAINER_TONE}>Trainer</Chip>
        {t.specialization && <span className="text-[12px] text-gyment-muted truncate">{t.specialization}</span>}
      </div>
      <span className="text-[13px] text-gyment-text tabular-nums"><span className="md:hidden text-gyment-muted">Mobile · </span>{t.phone || '—'}</span>
      <span className="text-[13px] text-gyment-muted">{t.assignedMembersCount} member{t.assignedMembersCount === 1 ? '' : 's'}</span>
      <StatusDot label={st.label} dot={st.dot} text={st.text} />
      <RowActions
        primary={{ key: 'edit', label: 'Edit', onClick: onEdit }}
        more={[
          { key: 'pw', label: 'Set new password', icon: <KeyRound className="w-4 h-4" />, disabled: !t.canResetPassword, reason: 'They also work at another gym, so only they can change it.', onClick: onReset },
          { key: 'remove', label: 'Remove trainer', icon: <Trash2 className="w-4 h-4" />, danger: true, onClick: onRemove },
        ]}
      />
    </>
  );
}

function StaffCells({ m, onEdit, onReset, onToggle, onRemove, onCoach }: { m: StaffMember; onEdit: () => void; onReset: () => void; onToggle: () => void; onRemove: () => void; onCoach?: () => void }) {
  const locked = m.isYou || m.isOwner;
  const lockReason = m.isOwner ? 'The gym owner can’t be changed here.' : 'You can’t do this to your own account.';
  return (
    <>
      <PersonCell
        name={m.name}
        sub={m.email}
        badge={
          <>
            {m.isOwner && <Chip className="bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300 !h-5 !px-2 gap-1"><Crown className="w-3 h-3" /> Owner</Chip>}
            {m.coach && <Chip className="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 !h-5 !px-2 gap-1"><Dumbbell className="w-3 h-3" /> Trainer too</Chip>}
            {m.isYou && <Chip className="bg-primary/10 text-primary-dark dark:text-primary !h-5 !px-2">You</Chip>}
          </>
        }
      />
      <div className="flex md:flex-col md:items-start items-center gap-2 md:gap-0.5 min-w-0">
        <Chip className={STAFF_ROLE_META[m.role].tone}>{STAFF_ROLE_META[m.role].label}</Chip>
        {m.designation && <span className="text-[12px] text-gyment-muted truncate">{m.designation}</span>}
      </div>
      <span className="text-[13px] text-gyment-text tabular-nums"><span className="md:hidden text-gyment-muted">Mobile · </span>{m.phone || '—'}</span>
      <span className="text-[13px] text-gyment-muted">Signed in {m.lastLogin ? timeAgo(m.lastLogin) : 'never'}</span>
      <StatusDot {...ACCOUNT_STATUS_META[m.status]} />
      <RowActions
        primary={{ key: 'edit', label: 'Edit', onClick: onEdit }}
        more={[
          ...(onCoach && m.role === 'GYM_ADMIN' ? [{ key: 'coach', label: m.coach ? 'Stop working as a trainer' : 'Also works as a trainer', icon: <Dumbbell className="w-4 h-4" />, onClick: onCoach }] : []),
          { key: 'pw', label: 'Set new password', icon: <KeyRound className="w-4 h-4" />, disabled: !m.canResetPassword, reason: m.isYou ? 'Change your own password in Settings.' : m.isOwner ? 'Only the owner can change it.' : 'They also work at another gym, so only they can change it.', onClick: onReset },
          { key: 'toggle', label: m.status === 'ACTIVE' ? 'Disable login' : 'Enable login', icon: <Power className="w-4 h-4" />, disabled: locked, reason: lockReason, onClick: onToggle },
          { key: 'remove', label: 'Remove from gym', icon: <Trash2 className="w-4 h-4" />, danger: true, disabled: locked, reason: lockReason, onClick: onRemove },
        ]}
      />
    </>
  );
}
