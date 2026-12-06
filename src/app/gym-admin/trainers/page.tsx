'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { Dumbbell, Plus, RefreshCw } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { ListToolbar } from '@/components/gym-admin/shared/list/ListToolbar';
import { EmptyState, PillButton, SkeletonRows, ListPagination } from '@/components/gym-admin/shared/list/ListKit';
import { ConfirmDialog } from '@/components/gym-admin/shared/list/ConfirmDialog';
import { PasswordResetModal } from '@/components/gym-admin/team/PasswordResetModal';
import { TrainerTable } from '@/components/gym-admin/trainers/TrainerTable';
import { TrainerFormModal } from '@/components/gym-admin/trainers/TrainerFormModal';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { trainersApi } from '@/lib/api/gymadmin/trainers.api';
import type { TrainerItem, TrainerList } from '@/types/team';

type StatusFilter = 'all' | 'active' | 'on_leave' | 'inactive';

export default function GymAdminTrainersPage() {
  const { message } = App.useApp();
  const list = usePagedQuery<TrainerList, { status: StatusFilter }>((q) => trainersApi.listTrainers(q), { status: 'all' });

  const [form, setForm] = useState<{ open: boolean; trainer: TrainerItem | null }>({ open: false, trainer: null });
  const [removing, setRemoving] = useState<TrainerItem | null>(null);
  const [pwFor, setPwFor] = useState<TrainerItem | null>(null);

  const data = list.data;
  const counts = data?.counts;
  const items = data?.items ?? [];
  const filtered = !!list.search || list.filters.status !== 'all';
  const openAdd = () => setForm({ open: true, trainer: null });

  return (
    <>
      <GymAdminTopbar
        title="Trainers"
        fab={[{ icon: Plus, label: 'Add trainer', onClick: openAdd }]}
        subtitle="Your coaches, their logins and the members assigned to them."
        actions={
          <PillButton onClick={openAdd} icon={Plus}>
            Add trainer
          </PillButton>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        <motion.div variants={dashItem}>
          <ListToolbar
            id="trainers"
            search={list.search}
            onSearch={list.setSearch}
            searching={list.searching}
            placeholder="Search name, mobile, email or specialization"
            filter={list.filters.status}
            onFilter={(v) => list.setFilter('status', v)}
            filters={[
              { value: 'all', label: 'All', count: counts?.all },
              { value: 'active', label: 'Active', count: counts?.active },
              { value: 'on_leave', label: 'On leave', count: counts?.onLeave },
              { value: 'inactive', label: 'Inactive', count: counts?.inactive },
            ]}
          />
        </motion.div>

        <motion.section variants={dashItem} className={`g-card p-0 overflow-hidden transition-opacity ${list.loading && data ? 'opacity-60' : ''}`}>
          {list.loading && !data ? (
            <SkeletonRows />
          ) : list.error && !data ? (
            <EmptyState
              icon={RefreshCw}
              title="Couldn’t load trainers"
              body={list.error.message}
              action={
                <PillButton onClick={list.reload} icon={RefreshCw} variant="ghost">
                  Try again
                </PillButton>
              }
            />
          ) : items.length === 0 ? (
            filtered ? (
              <EmptyState icon={Dumbbell} title="No trainers match" body="Try a different search or clear the filters." />
            ) : (
              <EmptyState
                icon={Dumbbell}
                title="No trainers yet"
                body="Add your first coach. They get their own login to see assigned members and build workouts."
                action={
                  <PillButton onClick={openAdd} icon={Plus}>
                    Add trainer
                  </PillButton>
                }
              />
            )
          ) : (
            <>
              <TrainerTable items={items} onEdit={(t) => setForm({ open: true, trainer: t })} onRemove={setRemoving} onReset={setPwFor} />
              <ListPagination page={data!.page} pageSize={data!.pageSize} total={data!.total} noun="trainers" onChange={list.setPage} />
            </>
          )}
        </motion.section>
      </motion.main>

      <TrainerFormModal open={form.open} trainer={form.trainer} onClose={() => setForm({ open: false, trainer: null })} onSaved={() => list.reload()} />

      <ConfirmDialog
        open={!!removing}
        danger
        title={`Remove ${removing?.name ?? ''}?`}
        body={
          <>
            Their login to this gym is removed.
            {removing && removing.assignedMembersCount > 0 ? (
              <>
                {' '}
                <b>
                  {removing.assignedMembersCount} member{removing.assignedMembersCount === 1 ? '' : 's'}
                </b>{' '}
                will become unassigned.
              </>
            ) : null}{' '}
            Tip: set them to <b>Inactive</b> instead if they may come back.
          </>
        }
        confirmLabel="Remove trainer"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          try {
            const r = await trainersApi.deleteTrainer(removing!.id);
            message.success(r.message || 'Removed');
            list.reload();
          } catch (e) {
            message.error((e as Error).message || 'Could not remove');
            throw e;
          }
        }}
      />

      <PasswordResetModal
        open={!!pwFor}
        personName={pwFor?.name ?? ''}
        onClose={() => setPwFor(null)}
        onSubmit={async (password, confirmPassword) => {
          await trainersApi.resetTrainerPassword(pwFor!.id, { password, confirmPassword });
        }}
      />
    </>
  );
}
