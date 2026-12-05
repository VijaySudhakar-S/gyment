'use client';

import React, { use, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { App, Dropdown } from 'antd';
import {
  ArrowLeft,
  Phone,
  Mail,
  Edit,
  Trash2,
  RefreshCw,
  Repeat,
  Ban,
  Power,
  MoreHorizontal,
  Clock,
} from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { MotionFadeIn, MotionStagger, MotionItem } from '@/components/shared/MotionContainer';
import { initials } from '@/lib/formatters';
import { gymsApi, GymData } from '@/lib/api/superadmin/gyms.api';
import type { SubscriptionItem } from '@/lib/api/superadmin/subscriptions.api';
import { GymDetailSkeleton } from '@/components/shared/skeletons';
import { EditGymModal } from '@/components/super-admin/modals/EditGymModal';
import { RenewGymSubscriptionModal } from '@/components/super-admin/modals/RenewGymSubscriptionModal';
import { EditSubscriptionRecordModal } from '@/components/super-admin/modals/EditSubscriptionRecordModal';
import { GymBillingPanel } from '@/components/super-admin/billing/GymBillingPanel';
import { DeleteGymModal, ToggleGymModal } from '@/components/super-admin/gyms/GymActionModals';

export default function GymDetailPage({
  params,
}: {
  params: Promise<{ gymId: string }>;
}) {
  const { message } = App.useApp();
  const { gymId } = use(params);
  const router = useRouter();

  const [gym, setGym] = useState<GymData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [billingKey, setBillingKey] = useState(0);

  // Modals state
  const [isEditGymOpen, setIsEditGymOpen] = useState(false);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [renewMode, setRenewMode] = useState<'RENEW' | 'UPGRADE'>('RENEW');
  const [toggling, setToggling] = useState(false);
  const [deleting, setDeleting] = useState(false);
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

  useEffect(() => {
    fetchGym();
  }, [fetchGym]);

  const handleRefreshAll = async () => {
    await fetchGym();
    setBillingKey((k) => k + 1);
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

  const adminUser = gym.primaryAdmin;
  const activeSub = gym.activeSubscription;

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
              className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center gap-2 cursor-pointer transition-colors hover:border-primary/40"
            >
              <Edit className="w-3.5 h-3.5 text-gyment-muted" />
              <span>Edit Details</span>
            </button>

            {gym.activeSubscription?.status === 'ACTIVE' && (
              <button
                type="button"
                onClick={() => {
                  setRenewMode('UPGRADE');
                  setIsRenewModalOpen(true);
                }}
                className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center gap-2 cursor-pointer transition-colors hover:border-primary/40"
              >
                <Repeat className="w-3.5 h-3.5 text-gyment-muted" />
                <span>Upgrade plan</span>
              </button>
            )}

            {/* Prominent Renew Subscription Button */}
            <button
              type="button"
              onClick={() => {
                setRenewMode('RENEW');
                setIsRenewModalOpen(true);
              }}
              className="h-10 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Renew Subscription</span>
            </button>

            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: [
                  gym.status === 'SUSPENDED' || gym.status === 'INACTIVE'
                    ? { key: 'activate', icon: <Power className="w-4 h-4" />, label: 'Activate gym', onClick: () => setToggling(true) }
                    : { key: 'suspend', danger: true, icon: <Ban className="w-4 h-4" />, label: 'Suspend gym', onClick: () => setToggling(true) },
                  { type: 'divider' },
                  { key: 'delete', danger: true, icon: <Trash2 className="w-4 h-4" />, label: 'Delete gym', onClick: () => setDeleting(true) },
                ],
              }}
            >
              <button
                type="button"
                aria-label="More actions"
                className="g-glass w-10 h-10 rounded-full border flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:border-primary/40 cursor-pointer transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </Dropdown>
          </div>
        </div>

        {/* 1. Executive Gym Profile Header Card (Mirrors Gym Admin Member Profile Card) */}
        <MotionFadeIn delay={0.05}>
          <div className="g-card p-5 sm:p-6">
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

        {/* 3. Billing: invoices + payments */}
        <MotionFadeIn delay={0.15}>
          <div id="billing" className="scroll-mt-24">
            <GymBillingPanel
              gymId={gym.id}
              gymName={gym.name}
              refreshKey={billingKey}
              onRenew={() => {
                setRenewMode('RENEW');
                setIsRenewModalOpen(true);
              }}
              onEditRecord={(sub) => setEditingSubRecord(sub)}
              onChanged={fetchGym}
            />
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
          <div className="g-card p-4 sm:p-5">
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
        initialMode={renewMode}
        onSuccess={handleRefreshAll}
      />

      <ToggleGymModal
        gym={toggling ? gym : null}
        onClose={() => setToggling(false)}
        onDone={handleRefreshAll}
        onNeedsRenew={() => {
          setRenewMode('RENEW');
          setIsRenewModalOpen(true);
        }}
      />
      <DeleteGymModal gym={deleting ? gym : null} onClose={() => setDeleting(false)} onDeleted={() => router.push('/super-admin/gyms')} />

      {/* Edit History Record Modal */}
      <EditSubscriptionRecordModal
        open={!!editingSubRecord}
        onClose={() => setEditingSubRecord(null)}
        subscription={editingSubRecord}
        onSuccess={handleRefreshAll}
      />
    </>
  );
}
