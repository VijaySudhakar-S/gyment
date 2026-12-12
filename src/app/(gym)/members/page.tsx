'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { App, Select } from 'antd';
import { motion } from 'framer-motion';
import { Plus, RefreshCw, UsersRound } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { Toggle } from '@/components/shared/ModalShell';
import { ListToolbar } from '@/components/gym-admin/shared/list/ListToolbar';
import { EmptyState, ListPagination, PillButton, SkeletonRows } from '@/components/gym-admin/shared/list/ListKit';
import { ConfirmDialog } from '@/components/gym-admin/shared/list/ConfirmDialog';
import { MembersTable } from '@/components/gym-admin/members/MembersTable';
import Link from 'next/link';
import { FileSpreadsheet, Lock } from 'lucide-react';
import { useRestricted } from '@/hooks/useRestricted';
import { enquiriesApi } from '@/lib/api/gymadmin/enquiries.api';
import { AddMemberModal } from '@/components/gym-admin/members/AddMemberModal';
import { EditMemberModal } from '@/components/gym-admin/members/EditMemberModal';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useApi } from '@/hooks/useApi';
import { usePermissions } from '@/hooks/usePermissions';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { membershipPlansApi } from '@/lib/api/gymadmin/membershipPlans.api';
import { trainersApi } from '@/lib/api/gymadmin/trainers.api';
import type { MemberList, MemberListItem } from '@/types/memberships';
import type { MemberStateFilter } from '@/types/membershipsUi';

type Filters = { state: MemberStateFilter; planId: string; trainerId: string; dues: 'all' | 'yes'; workout: 'all' | 'none' };
type Confirm = { kind: 'toggle' | 'delete'; member: MemberListItem } | null;

export default function MembersPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const { hasFeature, openCompareModal } = useGymAdmin();
  const perm = usePermissions();
  const canAssignTrainer = hasFeature('trainer_workouts');

  const list = usePagedQuery<MemberList, Filters>((q) => membersApi.listMembers(q), { state: 'all', planId: '', trainerId: '', dues: 'all', workout: 'all' });
  const plans = useApi(() => membershipPlansApi.planOptions(), []);
  const trainers = useApi(() => (canAssignTrainer ? trainersApi.getTrainers() : Promise.resolve({ status: true, data: [] })), [canAssignTrainer]);

  const [addOpen, setAddOpen] = useState(false);
  const canImport = perm.can('members.import');
  const r = useRestricted();
  const [fromEnquiry, setFromEnquiry] = useState<{ id: string; name: string; phone: string; notes: string } | null>(null);
  // dashboard quick action: ?add=1 opens the modal straight away
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('add') !== '1') return;
    window.history.replaceState(null, '', window.location.pathname);
    const h = setTimeout(() => {
      if (q.get('enquiry')) setFromEnquiry({ id: q.get('enquiry')!, name: q.get('name') ?? '', phone: q.get('phone') ?? '', notes: q.get('note') ?? '' });
      setAddOpen(true);
    }, 0);
    return () => clearTimeout(h);
  }, []);
  const [editing, setEditing] = useState<MemberListItem | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const data = list.data;
  const c = data?.counts;
  const items = data?.items ?? [];
  const filtered = !!list.search || list.filters.state !== 'all' || !!list.filters.planId || !!list.filters.trainerId || list.filters.dues === 'yes';
  const open = (m: MemberListItem) => router.push(`/members/${m.id}`);
  const openAdd = () => setAddOpen(true);

  const runConfirm = async () => {
    if (!confirm) return;
    const m = confirm.member;
    try {
      const r = confirm.kind === 'delete' ? await membersApi.deleteMember(m.id) : await membersApi.updateMember(m.id, { status: m.state === 'inactive' ? 'ACTIVE' : 'INACTIVE' });
      message.success(r.message || 'Done');
      list.reload();
    } catch (e) {
      const x = e as { code?: string; message?: string };
      if (x.code === 'PLAN_LIMIT_REACHED') openCompareModal();
      message.error(x.message || 'Something went wrong');
      throw e;
    }
  };

  return (
    <>
      <GymAdminTopbar
        title="Members"
        fab={[canImport ? { icon: FileSpreadsheet, label: 'Import from Excel', href: '/members/import' } : { icon: FileSpreadsheet, label: 'Import from Excel', onClick: () => r.notify('Importing members') }, { icon: Plus, label: 'Add member', onClick: openAdd }]}
        subtitle="Everyone who trains at your gym — plans, dues and visits."
        actions={
          <div className="flex items-center gap-2">
            {canImport ? (
              <Link href="/members/import" className="h-10 px-4 rounded-full g-glass border inline-flex items-center gap-2 text-[13.5px] font-semibold !text-gyment-text">
                <FileSpreadsheet className="w-4 h-4" /> Import from Excel
              </Link>
            ) : (
              <button type="button" onClick={() => r.notify('Importing members')} className="h-10 px-4 rounded-full g-glass border inline-flex items-center gap-2 text-[13.5px] font-semibold text-gyment-muted cursor-pointer">
                <Lock className="w-3.5 h-3.5" /> Import from Excel
              </button>
            )}
            <PillButton onClick={openAdd} icon={Plus}>
              Add member
            </PillButton>
          </div>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        <motion.div variants={dashItem} className="space-y-3">
          <ListToolbar
            id="members"
            search={list.search}
            onSearch={list.setSearch}
            searching={list.searching}
            placeholder="Search name, mobile, code or email"
            filter={list.filters.state}
            onFilter={(v) => list.setFilter('state', v)}
            filters={[]}
            right={
              <div className="flex flex-nowrap items-center xl:justify-end gap-2 overflow-x-auto [scrollbar-width:none] -mx-4 px-4 lg:mx-0 lg:px-0 py-0.5 [mask-image:linear-gradient(to_right,#000_82%,transparent)] lg:[mask-image:none]">
                <Select
                  aria-label="Status"
                  value={list.filters.state}
                  onChange={(v) => list.setFilter('state', v ?? 'all')}
                  className="auth-pill-select w-[150px] shrink-0"
                  options={[
                    { value: 'all', label: `All statuses${c ? ` (${c.all})` : ''}` },
                    { value: 'active', label: `Active${c ? ` (${c.active})` : ''}` },
                    { value: 'expiring', label: `Expiring${c ? ` (${c.expiring})` : ''}` },
                    { value: 'expired', label: `Expired${c ? ` (${c.expired})` : ''}` },
                    { value: 'frozen', label: 'Frozen' },
                    { value: 'no_plan', label: `No plan${c ? ` (${c.no_plan})` : ''}` },
                    { value: 'inactive', label: `Inactive${c ? ` (${c.inactive})` : ''}` },
                  ]}
                />
                <Select
                  aria-label="Plan"
                  value={list.filters.planId || undefined}
                  onChange={(v) => list.setFilter('planId', v ?? '')}
                  allowClear
                  placeholder="All plans"
                  className="auth-pill-select w-[135px] shrink-0"
                  options={(plans.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
                />
                {canAssignTrainer && (
                  <Select
                    aria-label="Trainer"
                    value={list.filters.trainerId || undefined}
                    onChange={(v) => list.setFilter('trainerId', v ?? '')}
                    allowClear
                    placeholder="All trainers"
                    className="auth-pill-select w-[135px] shrink-0"
                    options={[{ value: 'none', label: 'Not assigned' }, ...(trainers.data ?? []).map((t) => ({ value: t.id, label: t.name }))]}
                  />
                )}
                <label className="shrink-0 inline-flex items-center gap-2 h-10 pl-2 pr-3.5 rounded-full g-glass border text-[13px] text-gyment-text cursor-pointer whitespace-nowrap">
                  <Toggle checked={list.filters.dues === 'yes'} onChange={(v) => list.setFilter('dues', v ? 'yes' : 'all')} label="Only with dues" />
                  With dues {c ? <span className="text-gyment-muted tabular-nums">{c.withDues}</span> : null}
                </label>
                {hasFeature('trainer_workouts') && (
                  <label className="shrink-0 inline-flex items-center gap-2 h-10 pl-2 pr-3.5 rounded-full g-glass border text-[13px] text-gyment-text cursor-pointer whitespace-nowrap">
                    <Toggle checked={list.filters.workout === 'none'} onChange={(v) => list.setFilter('workout', v ? 'none' : 'all')} label="No workout plan" />
                    No workout {c ? <span className="text-gyment-muted tabular-nums">{c.noWorkout}</span> : null}
                  </label>
                )}
              </div>
            }
          />
        </motion.div>

        <motion.section variants={dashItem} className={`g-card p-0 overflow-hidden transition-opacity ${list.loading && data ? 'opacity-60' : ''}`}>
          {list.loading && !data ? (
            <SkeletonRows rows={6} />
          ) : list.error && !data ? (
            <EmptyState icon={RefreshCw} title="Couldn’t load members" body={list.error.message} action={<PillButton onClick={list.reload} icon={RefreshCw} variant="ghost">Try again</PillButton>} />
          ) : items.length === 0 ? (
            filtered ? (
              <EmptyState icon={UsersRound} title="No members match" body="Try a different search or clear some filters." />
            ) : (
              <EmptyState icon={UsersRound} title="No members yet" body="Add your first member with their plan and payment — it takes under a minute." action={<PillButton onClick={openAdd} icon={Plus}>Add member</PillButton>} />
            )
          ) : (
            <>
              <MembersTable
                items={items}
                canDelete
                onOpen={open}
                onEdit={setEditing}
                onToggleActive={(m) => setConfirm({ kind: 'toggle', member: m })}
                onDelete={r.lock('members.delete', 'Deleting members', (m: MemberListItem) => setConfirm({ kind: 'delete', member: m }))}
              />
              <ListPagination page={data!.page} pageSize={data!.pageSize} total={data!.total} noun="members" onChange={list.setPage} />
            </>
          )}
        </motion.section>
      </motion.main>

      <AddMemberModal
        open={addOpen}
        plans={plans.data ?? []}
        trainers={trainers.data ?? []}
        canAssignTrainer={canAssignTrainer}
        initial={fromEnquiry ?? undefined}
        onClose={() => {
          setAddOpen(false);
          setFromEnquiry(null);
        }}
        onSaved={(r) => {
          if (fromEnquiry) enquiriesApi.act(fromEnquiry.id, { action: 'joined', memberId: r.id }).catch(() => undefined);
          list.reload();
          plans.reload();
        }}
      />

      <EditMemberModal
        open={!!editing}
        member={editing ? { id: editing.id, name: editing.name, phone: editing.phone, email: editing.email, gender: editing.gender, trainerId: editing.trainer?.id ?? null } : null}
        trainers={trainers.data ?? []}
        canAssignTrainer={canAssignTrainer}
        onClose={() => setEditing(null)}
        onSaved={() => list.reload()}
      />

      <ConfirmDialog
        open={!!confirm}
        danger={confirm?.kind === 'delete' || confirm?.member.state !== 'inactive'}
        title={confirm?.kind === 'delete' ? `Delete ${confirm.member.name}?` : confirm?.member.state === 'inactive' ? `Mark ${confirm?.member.name} active?` : `Mark ${confirm?.member.name} inactive?`}
        body={
          confirm?.kind === 'delete'
            ? 'Their profile, plan history and attendance are removed for good. Members with payments can’t be deleted — mark them inactive instead.'
            : confirm?.member.state === 'inactive'
              ? 'They’ll show in your active lists again and can check in.'
              : 'They’ll be hidden from active lists and can’t check in. Their history and payments stay.'
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Delete member' : confirm?.member.state === 'inactive' ? 'Mark active' : 'Mark inactive'}
        onClose={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </>
  );
}
