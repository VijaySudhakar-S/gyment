'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { Plus, RefreshCw, UsersRound } from 'lucide-react';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { ListToolbar } from '@/components/gym-admin/shared/list/ListToolbar';
import { EmptyState, PillButton, SkeletonRows, ListPagination } from '@/components/gym-admin/shared/list/ListKit';
import { ConfirmDialog } from '@/components/gym-admin/shared/list/ConfirmDialog';
import { PasswordResetModal } from '@/components/gym-admin/team/PasswordResetModal';
import { StaffTable } from '@/components/gym-admin/staff/StaffTable';
import { StaffFormModal } from '@/components/gym-admin/staff/StaffFormModal';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useCoachToggle } from '@/hooks/useCoachToggle';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { staffApi } from '@/lib/api/gymadmin/staff.api';
import type { StaffList, StaffMember, StaffRoleKey } from '@/types/team';

type StatusFilter = 'all' | 'active' | 'inactive';
type Confirm = { kind: 'toggle' | 'remove'; member: StaffMember } | null;

export function StaffView({ addReq, role: only = 'all' }: { addReq: { n: number; role: StaffRoleKey } | null; role?: 'all' | StaffRoleKey }) {
  const { message } = App.useApp();
  const { openCompareModal } = useGymAdmin();
  const list = usePagedQuery<StaffList, { status: StatusFilter; role: 'all' | StaffRoleKey }>((q) => staffApi.listStaff(q), { status: 'all', role: only });
  const coach = useCoachToggle(() => list.reload());

  const [form, setForm] = useState<{ open: boolean; member: StaffMember | null }>({ open: false, member: null });
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [pwFor, setPwFor] = useState<StaffMember | null>(null);
  const [role, setRole] = useState<StaffRoleKey>('RECEPTIONIST');
  // "Add to team" on the Team page asks for a role, then opens this form
  const [seenReq, setSeenReq] = useState(0);
  if (addReq && addReq.n !== seenReq) {
    setSeenReq(addReq.n);
    setRole(addReq.role);
    setForm({ open: true, member: null });
  }

  const data = list.data;
  const counts = data?.counts;
  const items = data?.items ?? [];
  const filtered = !!list.search || list.filters.status !== 'all';

  const onError = (e: unknown) => {
    const x = e as { code?: string; message?: string };
    if (x.code === 'PLAN_LIMIT_REACHED') {
      message.warning(x.message);
      openCompareModal();
    } else message.error(x.message || 'Something went wrong');
    throw e;
  };

  const doConfirm = async () => {
    if (!confirm) return;
    const m = confirm.member;
    try {
      const r = confirm.kind === 'remove' ? await staffApi.removeStaff(m.id) : await staffApi.setStaffStatus(m.id, m.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      message.success(r.message || 'Done');
      list.reload();
    } catch (e) {
      onError(e);
    }
  };

  return (
    <>

      <motion.div variants={dashStagger} initial="hidden" animate="show" className="space-y-4">
        <motion.div variants={dashItem}>
          <ListToolbar
            id={`staff-${only}`}
            search={list.search}
            onSearch={list.setSearch}
            searching={list.searching}
            placeholder="Search name, email, mobile or title"
            filter={list.filters.status}
            onFilter={(v) => list.setFilter('status', v)}
            filters={[
              { value: 'all', label: 'All', count: counts?.all },
              { value: 'active', label: 'Active', count: counts?.active },
              { value: 'inactive', label: 'Disabled', count: counts?.inactive },
            ]}
            right={
              counts && (
                <span className="text-[12.5px] text-gyment-muted">
                  {counts.admins} admin{counts.admins === 1 ? '' : 's'} · {counts.frontDesk} front desk
                </span>
              )
            }
          />
        </motion.div>

        <motion.section variants={dashItem} className={`g-card p-0 overflow-hidden transition-opacity ${list.loading && data ? 'opacity-60' : ''}`}>
          {list.loading && !data ? (
            <SkeletonRows />
          ) : list.error && !data ? (
            <EmptyState
              icon={RefreshCw}
              title="Couldn’t load staff"
              body={list.error.message}
              action={
                <PillButton onClick={list.reload} icon={RefreshCw} variant="ghost">
                  Try again
                </PillButton>
              }
            />
          ) : items.length === 0 ? (
            filtered ? (
              <EmptyState icon={UsersRound} title="No one matches" body="Try a different name or clear the filters." />
            ) : (
              <EmptyState
                icon={UsersRound}
                title="No staff yet"
                body="Add front-desk staff or another admin so they can sign in and help run the gym."
                action={
                  <PillButton onClick={() => { setRole('RECEPTIONIST'); setForm({ open: true, member: null }); }} icon={Plus}>
                    Add staff
                  </PillButton>
                }
              />
            )
          ) : (
            <>
              <StaffTable
                onCoach={coach}
                items={items}
                onEdit={(m) => setForm({ open: true, member: m })}
                onToggle={(m) => setConfirm({ kind: 'toggle', member: m })}
                onRemove={(m) => setConfirm({ kind: 'remove', member: m })}
                onReset={setPwFor}
              />
              <ListPagination page={data!.page} pageSize={data!.pageSize} total={data!.total} noun="staff" onChange={list.setPage} />
            </>
          )}
        </motion.section>
      </motion.div>

      <StaffFormModal open={form.open} member={form.member} defaultRole={role} onClose={() => setForm({ open: false, member: null })} onSaved={() => list.reload()} />

      <ConfirmDialog
        open={!!confirm}
        danger={confirm?.kind === 'remove' || confirm?.member.status === 'ACTIVE'}
        title={confirm?.kind === 'remove' ? `Remove ${confirm.member.name}?` : confirm?.member.status === 'ACTIVE' ? `Disable ${confirm?.member.name}’s login?` : `Enable ${confirm?.member.name}’s login?`}
        body={
          confirm?.kind === 'remove'
            ? 'They will lose access to this gym straight away. Their Gyment account itself is not deleted, and you can add them again later.'
            : confirm?.member.status === 'ACTIVE'
              ? 'They won’t be able to sign in to this gym until you enable them again. Nothing else changes.'
              : 'They will be able to sign in again with their existing password.'
        }
        confirmLabel={confirm?.kind === 'remove' ? 'Remove' : confirm?.member.status === 'ACTIVE' ? 'Disable' : 'Enable'}
        onClose={() => setConfirm(null)}
        onConfirm={doConfirm}
      />

      <PasswordResetModal
        open={!!pwFor}
        personName={pwFor?.name ?? ''}
        onClose={() => setPwFor(null)}
        onSubmit={async (password, confirmPassword) => {
          await staffApi.resetStaffPassword(pwFor!.id, { password, confirmPassword });
        }}
      />
    </>
  );
}
