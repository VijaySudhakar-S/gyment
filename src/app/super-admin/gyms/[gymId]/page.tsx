'use client';

import React, { use, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { App, Table, Tag, Modal } from 'antd';
import type { TableColumnsType } from 'antd';
import {
  ArrowLeft,
  Calendar,
  Phone,
  Mail,
  Edit,
  Trash2,
  RefreshCw,
  History,
  Clock,
  Eye,
  SlidersHorizontal,
  Building2,
} from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { MotionFadeIn, MotionStagger, MotionItem } from '@/components/shared/MotionContainer';
import { initials, fmtRs } from '@/lib/formatters';
import { gymsApi, GymData } from '@/lib/api/superadmin/gyms.api';
import {
  subscriptionsApi,
  SubscriptionItem,
} from '@/lib/api/superadmin/subscriptions.api';
import { GymDetailSkeleton } from '@/components/shared/skeletons';
import { PrimaryButton } from '@/components/shared/PrimaryButton';
import { EditGymModal } from '@/components/super-admin/modals/EditGymModal';
import { RenewGymSubscriptionModal } from '@/components/super-admin/modals/RenewGymSubscriptionModal';
import { EditSubscriptionRecordModal } from '@/components/super-admin/modals/EditSubscriptionRecordModal';
import { ChangePlanModal } from '@/components/super-admin/modals/ChangePlanModal';

export default function GymDetailPage({
  params,
}: {
  params: Promise<{ gymId: string }>;
}) {
  const { message, modal } = App.useApp();
  const { gymId } = use(params);
  const router = useRouter();

  const [gym, setGym] = useState<GymData | null>(null);
  const [subscriptionsHistory, setSubscriptionsHistory] = useState<SubscriptionItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(false);

  // Modals state
  const [isEditGymOpen, setIsEditGymOpen] = useState(false);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [isChangePlanOpen, setIsChangePlanOpen] = useState(false);
  const [editingSubRecord, setEditingSubRecord] = useState<SubscriptionItem | null>(null);

  const fetchGym = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await gymsApi.getById(gymId);
      if (res.status && res.data) {
        setGym(res.data);
      }
    } catch (error: any) {
      message.error(error.message || 'Failed to load gym details');
    } finally {
      setIsLoading(false);
    }
  }, [gymId, message]);

  const fetchHistory = useCallback(async () => {
    try {
      setIsHistoryLoading(true);
      const res = await subscriptionsApi.getHistory(gymId);
      if (res.status && Array.isArray(res.data)) {
        setSubscriptionsHistory(res.data);
      }
    } catch (error) {
      console.error('Failed to load gym subscription history:', error);
    } finally {
      setIsHistoryLoading(false);
    }
  }, [gymId]);

  useEffect(() => {
    fetchGym();
    fetchHistory();
  }, [fetchGym, fetchHistory]);

  const handleRefreshAll = async () => {
    await Promise.all([fetchGym(), fetchHistory()]);
  };

  if (isLoading) {
    return (
      <>
        <Topbar title="Loading Gym..." subtitle="Fetching gym profile and records..." />
        <main className="p-4 sm:p-5 w-full mx-auto">
          <GymDetailSkeleton />
        </main>
      </>
    );
  }

  if (!gym) {
    return (
      <>
        <Topbar title="Gym Not Found" subtitle="Requested gym profile does not exist." />
        <main className="p-4 sm:p-5 w-full mx-auto">
          <div className="p-8 text-center bg-white border border-gyment-border rounded-[14px]">
            <h2 className="text-[16px] font-bold text-gyment-text mb-2">Gym Not Found</h2>
            <p className="text-[13px] text-gyment-muted mb-4">
              The gym with ID {gymId} does not exist or has been removed.
            </p>
            <Link
              href="/super-admin/gyms"
              className="text-primary-dark font-bold text-[13px] hover:underline"
            >
              ← Return to Gyms
            </Link>
          </div>
        </main>
      </>
    );
  }

  const handleToggleStatus = () => {
    const isSuspended = gym.status === 'SUSPENDED';
    modal.confirm({
      title: isSuspended ? 'Activate this gym?' : 'Suspend this gym?',
      content: isSuspended
        ? `Are you sure you want to reactivate ${gym.name}?`
        : `Are you sure you want to suspend ${gym.name}? Owners and staff will lose access.`,
      okText: isSuspended ? 'Activate Gym' : 'Suspend Gym',
      okType: !isSuspended ? 'danger' : 'primary',
      centered: true,
      onOk: async () => {
        try {
          const newStatus = isSuspended ? 'ACTIVE' : 'SUSPENDED';
          const res = await gymsApi.toggleStatus(gym.id, newStatus);
          if (res.status) {
            message.success(isSuspended ? 'Gym activated successfully' : 'Gym suspended successfully');
            await handleRefreshAll();
          }
        } catch (error: any) {
          message.error(error.message || 'Failed to toggle gym status');
        }
      },
    });
  };

  const handleDeleteGym = () => {
    modal.confirm({
      title: 'Permanently Delete Gym?',
      content: (
        <div className="space-y-2 text-sm">
          <p>You are about to permanently delete <b className="text-red-600">{gym.name}</b>.</p>
          <p className="text-gyment-muted">This will drop the tenant database schema and remove all associated users and subscriptions.</p>
          <p className="font-semibold text-red-600">This action cannot be undone.</p>
        </div>
      ),
      okText: `Delete ${gym.name}`,
      okType: 'danger',
      centered: true,
      onOk: async () => {
        try {
          const res = await gymsApi.delete(gym.id);
          if (res.status) {
            message.success('Gym deleted successfully');
            router.push('/super-admin/gyms');
          }
        } catch (error: any) {
          message.error(error.message || 'Failed to delete gym');
        }
      },
    });
  };

  const handleDeleteHistoryRecord = (record: SubscriptionItem) => {
    modal.confirm({
      title: 'Delete Subscription Record?',
      content: `Are you sure you want to delete this subscription record (${record.planName} - ${fmtRs(record.price)})? This will remove it from the gym ledger.`,
      okText: 'Delete Record',
      okType: 'danger',
      centered: true,
      onOk: async () => {
        try {
          const res = await subscriptionsApi.delete(record.id);
          if (res.status) {
            message.success('Subscription record deleted successfully');
            await handleRefreshAll();
          }
        } catch (error: any) {
          message.error(error.message || 'Failed to delete subscription record');
        }
      },
    });
  };

  const adminUser = gym.primaryAdmin;
  const activeSub = gym.activeSubscription;

  // Subscription History Table Columns
  const historyColumns: TableColumnsType<SubscriptionItem> = [
    {
      title: 'PLAN',
      dataIndex: 'planName',
      key: 'planName',
      render: (text: string, record: SubscriptionItem) => {
        const isCurrent = activeSub?.id === record.id;
        return (
          <div className="flex items-center gap-2">
            <span className="font-bold text-gyment-text text-[13px]">{text}</span>
            {isCurrent && (
              <Tag color="success" className="text-[10px] font-bold uppercase rounded-md px-1.5 py-0 border-0">
                Active
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: 'BILLING CYCLE',
      key: 'billingCycle',
      render: (_, record: SubscriptionItem) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 text-xs text-gyment-text font-medium">
            <span>{new Date(record.startDate).toLocaleDateString()}</span>
            <span className="text-gyment-muted">→</span>
            <span>{new Date(record.renewalDate).toLocaleDateString()}</span>
          </div>
          <span className="text-[11px] text-gyment-muted font-normal capitalize">
            {record.billingCycle.toLowerCase()} cycle
          </span>
        </div>
      ),
    },
    {
      title: 'TOTAL FEE',
      dataIndex: 'price',
      key: 'price',
      render: (val: number) => (
        <span className="font-semibold text-gyment-text text-xs">
          {fmtRs(val)}
        </span>
      ),
    },
    {
      title: 'PAYMENT & STATUS',
      key: 'paymentStatus',
      render: (_, record: SubscriptionItem) => {
        const isPaid = record.status === 'ACTIVE' || record.status === 'TRIAL';
        const notes = record.notes || '';
        const methodMatch = notes.match(/via ([^|]+)/i) || notes.match(/paid via ([^|]+)/i);
        const method = methodMatch ? methodMatch[1].trim() : (isPaid ? 'Recorded' : null);

        return (
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 w-fit text-[11px] font-bold px-2 py-0.5 rounded-full ${isPaid
                    ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                  }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {record.status}
              </span>
            </div>
            {method && (
              <span className="text-[10.5px] text-gyment-muted font-medium">
                via {method}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'NOTES / REF',
      dataIndex: 'notes',
      key: 'notes',
      render: (notes: string | null) => (
        <span className="text-[11px] text-gyment-muted truncate max-w-[200px] block" title={notes || undefined}>
          {notes || '—'}
        </span>
      ),
    },
    {
      title: 'ACTION',
      key: 'actions',
      align: 'right',
      render: (_, record: SubscriptionItem) => (
        <div className="flex items-center justify-end gap-1.5">
          <span className="text-[11px] text-emerald-600 font-semibold px-1">
            Settled ✓
          </span>
          {/* Edit Button */}
          <button
            type="button"
            onClick={() => setEditingSubRecord(record)}
            className="p-1.5 text-gyment-muted hover:text-emerald-600 hover:bg-neutral-100 rounded-md transition cursor-pointer"
            title="Edit Plan / Dates / Amount"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>

          {/* Delete Button */}
          <button
            type="button"
            onClick={() => handleDeleteHistoryRecord(record)}
            className="p-1.5 text-gyment-muted hover:text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer"
            title="Delete Subscription Record"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <Topbar
        title="Gym Profile"
        subtitle="Manage gym details, current SaaS subscription, and view complete history."
      />
      <main className="p-4 sm:p-5 w-full mx-auto space-y-6">
        {/* Top Back Navigation & Action Bar (Matching Gym Admin Member Detail reference) */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/super-admin/gyms"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-gyment-muted hover:text-gyment-text transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Gyms</span>
          </Link>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setIsEditGymOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-gyment-border text-gyment-text text-[13px] font-semibold rounded-lg hover:bg-neutral-50 transition shadow-2xs cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-gyment-muted" />
              <span>Edit Details</span>
            </button>

            {/* Prominent Renew Subscription Button */}
            <button
              type="button"
              onClick={() => setIsRenewModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold rounded-lg transition shadow-2xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Renew Subscription</span>
            </button>

            <button
              type="button"
              onClick={handleDeleteGym}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-red-50 text-red-600 hover:bg-red-100 text-[13px] font-semibold rounded-lg transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* 1. Executive Gym Profile Header Card (Mirrors Gym Admin Member Profile Card) */}
        <MotionFadeIn delay={0.05}>
          <div className="bg-white border border-gyment-border rounded-2xl p-5 sm:p-6 shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-center gap-4 sm:gap-5">
                <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 font-extrabold text-2xl flex items-center justify-center shrink-0">
                  {initials(gym.name)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-xl sm:text-2xl font-black text-gyment-text tracking-tight m-0">
                      {gym.name}
                    </h1>
                    <StatusBadge status={gym.status} />
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700">
                      Plan: {activeSub?.planName || 'No Active Plan'}
                    </span>
                    {activeSub && (() => {
                      const daysLeft = Math.ceil((new Date(activeSub.renewalDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                      const isExpired = daysLeft < 0;
                      return (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full bg-neutral-100 text-gyment-text">
                          <Clock className={`w-3 h-3 ${!isExpired ? 'text-emerald-600' : 'text-rose-500'}`} />
                          <span className={`text-[11px] font-bold ${!isExpired ? 'text-emerald-600' : 'text-rose-500'}`}>
                            {!isExpired ? `${daysLeft}d left` : 'Expired'}
                          </span>
                        </span>
                      );
                    })()}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-2.5 text-xs text-gyment-muted">
                    <span className="text-[12px] text-gyment-muted font-medium">
                      Code: <b className="text-gyment-text">{gym.code}</b> • Schema: <b className="text-gyment-text">{gym.schemaName}</b>
                    </span>
                    {(gym.contactPhone || gym.ownerPhone || adminUser?.phone) && (
                      <span className="flex items-center gap-1.5 font-medium text-gyment-text">
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{gym.contactPhone || gym.ownerPhone || adminUser?.phone}</span>
                      </span>
                    )}
                    {(gym.contactEmail || adminUser?.email) && (
                      <span className="flex items-center gap-1.5 font-medium text-gyment-text">
                        <Mail className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{gym.contactEmail || adminUser?.email}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick Facility Info */}
              <div className="flex items-center gap-4 bg-gyment-bg p-3 rounded-xl border border-gyment-border self-stretch md:self-auto">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gyment-muted">
                    Location
                  </div>
                  <div className="text-[13px] font-bold text-gyment-text">
                    {gym.location || '—'}
                  </div>
                </div>
                <div className="w-[1px] h-8 bg-gyment-border" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gyment-muted">
                    Owner
                  </div>
                  <div className="text-[13px] font-bold text-gyment-text">
                    {gym.ownerName || adminUser?.name || '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </MotionFadeIn>

        {/* 2. Overview Stat Cards */}
        <MotionFadeIn delay={0.1}>
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-[15.5px] font-bold text-gyment-text m-0">Subscription & Facility Overview</h2>
          </div>
          <MotionStagger className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MotionItem><StatCard label="Location" value={gym.location || '-'} /></MotionItem>
            <MotionItem><StatCard label="Current Plan" value={activeSub?.planName || 'None'} /></MotionItem>
            <MotionItem><StatCard label="Billing Cycle" value={activeSub?.billingCycle ? `${activeSub.billingCycle.toLowerCase()}` : '-'} /></MotionItem>
            <MotionItem>
              <StatCard
                label="Renewal Date"
                value={activeSub ? new Date(activeSub.renewalDate).toLocaleDateString() : '-'}
                badge={
                  activeSub && (() => {
                    const daysLeft = Math.ceil((new Date(activeSub.renewalDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                    if (daysLeft < 0) return { text: 'Overdue', color: 'red' as const };
                    if (daysLeft <= 7) return { text: `${daysLeft}d left`, color: 'red' as const };
                    if (daysLeft <= 30) return { text: `${daysLeft}d left`, color: 'amber' as const };
                    return { text: `${daysLeft}d left`, color: 'green' as const };
                  })()
                }
              />
            </MotionItem>
          </MotionStagger>
        </MotionFadeIn>

        {/* 3. Dedicated Gym Subscription & Payment Ledger (Mirrors Gym Admin Member Membership & Payment Ledger) */}
        <MotionFadeIn delay={0.15}>
          <div className="bg-white border border-gyment-border rounded-2xl p-5 sm:p-6 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-gyment-text flex items-center gap-2 m-0">
                  <History className="w-4 h-4 text-emerald-600" />
                  Gym Subscription & Payment Ledger
                </h3>
                <p className="text-xs text-gyment-muted mt-0.5">
                  Track all subscribed plans, renewal dates, and full lifecycle history for {gym.name}
                </p>
              </div>
            </div>

            {/* Ant Design History Table */}
            <div className="overflow-x-auto">
              <Table<SubscriptionItem>
                rowKey="id"
                columns={historyColumns}
                dataSource={subscriptionsHistory}
                loading={isHistoryLoading}
                pagination={{
                  pageSize: 5,
                  showSizeChanger: true,
                  pageSizeOptions: ['5', '10', '20'],
                  showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
                }}
                locale={{
                  emptyText: (
                    <div className="py-8 text-center text-gyment-muted text-xs">
                      No prior subscription records found for this gym. Click <b>Renew Plan</b> to add one.
                    </div>
                  ),
                }}
              />
            </div>
          </div>
        </MotionFadeIn>

        {/* 4. Gym Owner & Contact Section */}
        <MotionFadeIn delay={0.2}>
          <div className="flex items-baseline justify-between mb-3">
            <div>
              <h2 className="text-[15.5px] font-bold text-gyment-text m-0">Owner & Primary Contact</h2>
              <p className="text-[12px] text-gyment-muted m-0">Contact details on file</p>
            </div>
          </div>
          <div className="bg-white border border-gyment-border rounded-xl p-4 sm:p-5">
            <div className="space-y-0.5 text-[13px]">
              <div className="flex justify-between py-2 border-b border-dashed border-gyment-border">
                <span className="text-gyment-muted">Primary Admin / Owner</span>
                <span className="font-semibold text-gyment-text">{gym.ownerName || adminUser?.name || '-'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-dashed border-gyment-border">
                <span className="text-gyment-muted">Contact Email</span>
                <span className="font-semibold text-gyment-text">{gym.contactEmail || adminUser?.email || '-'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-dashed border-gyment-border">
                <span className="text-gyment-muted">Contact Phone</span>
                <span className="font-semibold text-gyment-text">{gym.contactPhone || adminUser?.phone || '-'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-dashed border-gyment-border">
                <span className="text-gyment-muted">Address</span>
                <span className="font-semibold text-gyment-text">
                  {[gym.address, gym.city, gym.state, gym.pincode].filter(Boolean).join(', ') || '-'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-dashed border-gyment-border">
                <span className="text-gyment-muted">Account Registered</span>
                <span className="font-semibold text-gyment-text">{new Date(gym.createdAt).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-dashed border-gyment-border items-center">
                <span className="text-gyment-muted">Status</span>
                <StatusBadge status={gym.status} />
              </div>
            </div>

            <div className="flex items-center gap-2.5 mt-4 pt-2">
              {(gym.contactEmail || adminUser?.email) && (
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = `mailto:${gym.contactEmail || adminUser?.email}`;
                  }}
                  className="border border-gyment-border bg-white hover:bg-gyment-bg px-3 py-1.5 rounded-lg text-[12px] font-semibold text-gyment-text transition-colors cursor-pointer"
                >
                  Contact Owner
                </button>
              )}
            </div>
          </div>
        </MotionFadeIn>
      </main>

      {/* Edit Gym Details Modal */}
      <EditGymModal
        open={isEditGymOpen}
        onClose={() => setIsEditGymOpen(false)}
        gym={gym}
        onSuccess={handleRefreshAll}
      />

      {/* Renew Gym Subscription Modal */}
      <RenewGymSubscriptionModal
        open={isRenewModalOpen}
        onClose={() => setIsRenewModalOpen(false)}
        gymId={gym.id}
        gymName={gym.name}
        currentSub={gym.activeSubscription}
        onSuccess={handleRefreshAll}
      />

      {/* Edit History Record Modal */}
      <EditSubscriptionRecordModal
        open={!!editingSubRecord}
        onClose={() => setEditingSubRecord(null)}
        subscription={editingSubRecord}
        onSuccess={handleRefreshAll}
      />

      {/* Change Plan Modal */}
      <ChangePlanModal
        open={isChangePlanOpen}
        onClose={() => setIsChangePlanOpen(false)}
        gymId={gym.id}
        onSuccess={handleRefreshAll}
      />
    </>
  );
}
