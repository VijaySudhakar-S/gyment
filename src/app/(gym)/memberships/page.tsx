'use client';

import { useRestricted } from '@/hooks/useRestricted';
import { PlanCardsSkeleton } from '@/components/gym-admin/shared/Skeletons';
import React, { useState } from 'react';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { CreditCard, Plus, RefreshCw } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { ListToolbar } from '@/components/gym-admin/shared/list/ListToolbar';
import { EmptyState, ListPagination, PillButton } from '@/components/gym-admin/shared/list/ListKit';
import { ConfirmDialog } from '@/components/gym-admin/shared/list/ConfirmDialog';
import { PlanCard } from '@/components/gym-admin/memberships/PlanCard';
import { PlanFormModal } from '@/components/gym-admin/memberships/PlanFormModal';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { usePermissions } from '@/hooks/usePermissions';
import { membershipPlansApi } from '@/lib/api/gymadmin/membershipPlans.api';
import type { MembershipPlanItem, PlanList } from '@/types/memberships';
import type { PlanStatusFilter } from '@/types/membershipsUi';

type FormState = { open: boolean; plan: MembershipPlanItem | null; copyOf: MembershipPlanItem | null };
type Confirm = { kind: 'toggle' | 'delete'; plan: MembershipPlanItem } | null;

export default function MembershipPlansPage() {
  const { message } = App.useApp();
  const perm = usePermissions();
  const r = useRestricted();
  const newPlan = r.lock('plans.edit', 'Creating and editing plans', () => openNew());
  const list = usePagedQuery<PlanList, { status: PlanStatusFilter }>((q) => membershipPlansApi.listPlans(q), { status: 'all' }, 12);
  const [form, setForm] = useState<FormState>({ open: false, plan: null, copyOf: null });
  const [confirm, setConfirm] = useState<Confirm>(null);

  const data = list.data;
  const items = data?.items ?? [];
  const filtered = !!list.search || list.filters.status !== 'all';
  const openNew = () => setForm({ open: true, plan: null, copyOf: null });

  const runConfirm = async () => {
    if (!confirm) return;
    try {
      const r = confirm.kind === 'delete' ? await membershipPlansApi.deletePlan(confirm.plan.id) : await membershipPlansApi.setPlanActive(confirm.plan.id, !confirm.plan.isActive);
      message.success(r.message || 'Done');
      list.reload();
    } catch (e) {
      message.error((e as Error).message || 'Something went wrong');
      throw e;
    }
  };

  return (
    <>
      <GymAdminTopbar
        title="Membership Plans"
        fab={[{ icon: Plus, label: 'New plan', onClick: newPlan }]}
        subtitle="The packages you sell — price, duration and what’s included."
        actions={
          <PillButton onClick={newPlan} icon={Plus}>
            New plan
          </PillButton>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        <motion.div variants={dashItem}>
          <ListToolbar
            id="plans"
            search={list.search}
            onSearch={list.setSearch}
            searching={list.searching}
            placeholder="Search plans"
            filter={list.filters.status}
            onFilter={(v) => list.setFilter('status', v)}
            filters={[
              { value: 'all', label: 'All', count: data?.counts.all },
              { value: 'active', label: 'Active', count: data?.counts.active },
              { value: 'disabled', label: 'Disabled', count: data?.counts.disabled },
            ]}
          />
        </motion.div>

        {list.loading && !data ? (
          <motion.div variants={dashItem}>
            <PlanCardsSkeleton />
          </motion.div>
        ) : list.error && !data ? (
          <motion.section variants={dashItem} className="g-card">
            <EmptyState icon={RefreshCw} title="Couldn’t load plans" body={list.error.message} action={<PillButton onClick={list.reload} icon={RefreshCw} variant="ghost">Try again</PillButton>} />
          </motion.section>
        ) : items.length === 0 ? (
          <motion.section variants={dashItem} className="g-card">
            {filtered ? (
              <EmptyState icon={CreditCard} title="No plans match" body="Try a different search or clear the filter." />
            ) : (
              <EmptyState
                icon={CreditCard}
                title="Create your first plan"
                body="Plans like Monthly, Quarterly or Annual are what members sign up for. You need at least one before adding members."
                action={<PillButton onClick={newPlan} icon={Plus}>New plan</PillButton>}
              />
            )}
          </motion.section>
        ) : (
          <motion.div variants={dashItem} className={`transition-opacity ${list.loading ? 'opacity-60' : ''}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              <AnimatePresence initial={false}>
                {items.map((p, i) => (
                  <PlanCard
                    key={p.id}
                    plan={p}
                    index={i}
                    canManage
                    onEdit={r.lock('plans.edit', 'Editing plans', () => setForm({ open: true, plan: p, copyOf: null }))}
                    onDuplicate={r.lock('plans.edit', 'Creating plans', () => setForm({ open: true, plan: null, copyOf: p }))}
                    onToggle={r.lock('plans.edit', 'Turning plans on or off', () => setConfirm({ kind: 'toggle', plan: p }))}
                    onDelete={r.lock('plans.edit', 'Deleting plans', () => setConfirm({ kind: 'delete', plan: p }))}
                  />
                ))}
              </AnimatePresence>
            </div>
            {data!.total > data!.pageSize && (
              <div className="mt-4 g-card p-0 overflow-hidden">
                <ListPagination page={data!.page} pageSize={data!.pageSize} total={data!.total} noun="plans" onChange={list.setPage} sizes={[12, 24, 48]} />
              </div>
            )}
          </motion.div>
        )}
      </motion.main>

      <PlanFormModal open={form.open} plan={form.plan} copyOf={form.copyOf} onClose={() => setForm({ open: false, plan: null, copyOf: null })} onSaved={() => list.reload()} />

      <ConfirmDialog
        open={!!confirm}
        danger={confirm?.kind === 'delete'}
        title={confirm?.kind === 'delete' ? `Delete “${confirm.plan.name}”?` : confirm?.plan.isActive ? `Disable “${confirm?.plan.name}”?` : `Enable “${confirm?.plan.name}”?`}
        body={
          confirm?.kind === 'delete'
            ? 'This plan has never been used, so it can be deleted for good.'
            : confirm?.plan.isActive
              ? `It won’t be offered to new members or renewals. ${confirm.plan.activeMembers ? `The ${confirm.plan.activeMembers} member(s) on it keep their current period.` : ''}`
              : 'It will be available again for new members and renewals.'
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Delete plan' : confirm?.plan.isActive ? 'Disable' : 'Enable'}
        onClose={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </>
  );
}
