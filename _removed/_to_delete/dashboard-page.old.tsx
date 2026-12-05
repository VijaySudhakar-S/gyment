'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Table } from 'antd';
import { motion } from 'framer-motion';
import {
  Plus,
  Building2,
  CheckCircle2,
  FlaskConical,
  Ban,
  Users,
  CalendarClock,
  ChevronRight,
} from 'lucide-react';

import { Topbar } from '@/components/super-admin/header/Topbar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Timeline } from '@/components/shared/Timeline';
import { RevenueChart } from '@/components/charts/RevenueChart';
import { SubscriptionDonutChart } from '@/components/charts/SubscriptionDonutChart';
import { initials, fmtRs } from '@/lib/formatters';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { dashboardApi, DashboardOverviewData } from '@/lib/api/superadmin/dashboard.api';
import { GymData } from '@/lib/api/superadmin/gyms.api';
import { AddGymModal } from '@/components/super-admin/modals/AddGymModal';
import {
  DashCard,
  HeroPanel,
  MetricTile,
  MetricTileSkeleton,
  dashStagger,
  greetingFor,
  todayLabel,
} from '@/components/shared/DashboardKit';

export default function DashboardPage() {
  const router = useRouter();
  const [isAddGymModalOpen, setIsAddGymModalOpen] = useState(false);

  const [overview, setOverview] = useState<DashboardOverviewData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchDashboardData = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await dashboardApi.getOverview();
      if (res.status && res.data) {
        setOverview(res.data);
      }
    } catch (error) {
      console.error('Failed to load dashboard overview:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const totalGyms = overview?.totalGyms ?? 0;
  const activeGyms = overview?.activeGyms ?? 0;
  const trialGyms = overview?.trialGyms ?? 0;
  const suspendedGyms = overview?.suspendedGyms ?? 0;
  const totalMembers = overview?.totalMembers ?? 0;
  const mrr = overview?.monthlyRecurringRevenue ?? 0;
  const totalRevenue = overview?.totalRevenue ?? 0;
  const activeSubs = overview?.activeSubscriptions ?? 0;
  const expiringSubs = overview?.expiringSubscriptions ?? 0;
  const recentGyms: GymData[] = overview?.recentGyms ?? [];
  const activity = (overview?.recentActivity ?? []).map((a: any) => {
    let icon: 'GYM' | 'UPGRADE' | 'WARN' | 'BAN' | 'SUPPORT' | 'USERS' | 'REVENUE' | 'LOGIN' = 'GYM';
    let tone: 'green' | 'blue' | 'amber' | 'red' = 'blue';

    if (a.type === 'SUBSCRIPTION') {
      icon = 'UPGRADE';
      tone = 'amber';
    } else if (a.type === 'STATUS') {
      icon = 'WARN';
      tone = 'red';
    } else if (a.type === 'SETTINGS') {
      icon = 'SUPPORT';
      tone = 'blue';
    } else if (a.type === 'CREATE') {
      icon = 'GYM';
      tone = 'green';
    }

    return {
      id: a.id,
      t: a.action,
      d: a.details,
      ti: new Date(a.time).toLocaleDateString(),
      icon,
      tone,
    };
  });

  const firstName = (tokenStorage.getUser<{ name?: string }>()?.name || 'Admin').split(' ')[0];
  const showSkeleton = isLoading && !overview;

  return (
    <>
      <Topbar
        title={`${greetingFor()}, ${firstName}`}
        subtitle={`${todayLabel()} · Here's how the platform is doing.`}
        actions={
          <button
            type="button"
            onClick={() => setIsAddGymModalOpen(true)}
            className="group inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13.5px] font-semibold cursor-pointer transition-colors duration-200 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
            Add Gym
          </button>
        }
      />

      <motion.main
        variants={dashStagger}
        initial="hidden"
        animate="show"
        className="w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8 space-y-4 sm:space-y-5"
      >
        {/* Row 1 — revenue hero + platform tiles */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
          <HeroPanel
            className="xl:col-span-5"
            loading={showSkeleton}
            eyebrow="Monthly recurring revenue"
            value={fmtRs(mrr)}
            caption={`From ${activeSubs} active subscription${activeSubs === 1 ? '' : 's'}`}
            cta={{ label: 'Revenue', href: '/super-admin/revenue' }}
            stats={[
              { label: 'Annual run-rate', value: fmtRs(mrr * 12) },
              { label: 'Lifetime revenue', value: fmtRs(totalRevenue) },
              { label: 'Avg / active gym', value: activeGyms > 0 ? fmtRs(Math.round(mrr / activeGyms)) : fmtRs(0) },
            ]}
          />

          <motion.div variants={dashStagger} className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {showSkeleton ? (
              Array.from({ length: 6 }).map((_, i) => <MetricTileSkeleton key={i} />)
            ) : (
              <>
                <MetricTile label="Total gyms" value={totalGyms} hint="Registered on GYMENT" icon={Building2} tone="neutral" href="/super-admin/gyms" />
                <MetricTile label="Active gyms" value={activeGyms} hint="Operational" icon={CheckCircle2} tone="green" href="/super-admin/gyms" />
                <MetricTile label="On trial" value={trialGyms} hint="Under evaluation" icon={FlaskConical} tone="blue" href="/super-admin/gyms" />
                <MetricTile
                  label="Suspended"
                  value={suspendedGyms}
                  hint={suspendedGyms > 0 ? 'Action required' : 'All clear'}
                  icon={Ban}
                  tone={suspendedGyms > 0 ? 'red' : 'neutral'}
                  href="/super-admin/gyms"
                />
                <MetricTile label="Platform users" value={totalMembers.toLocaleString('en-IN')} hint="Gym staff & admins" icon={Users} tone="neutral" href="/super-admin/users" />
                <MetricTile
                  label="Expiring soon"
                  value={expiringSubs}
                  hint="Subscriptions · next 30 days"
                  icon={CalendarClock}
                  tone={expiringSubs > 0 ? 'amber' : 'neutral'}
                  href="/super-admin/subscriptions"
                />
              </>
            )}
          </motion.div>
        </div>

        {/* Row 2 — charts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          <DashCard className="lg:col-span-8" title="Platform revenue" subtitle="Last 6 months" href="/super-admin/revenue">
            <RevenueChart labels={overview?.revenueTrends?.labels || []} data={overview?.revenueTrends?.data || []} />
          </DashCard>
          <DashCard className="lg:col-span-4" title="Subscriptions by plan" subtitle="Active plans" href="/super-admin/subscriptions">
            <SubscriptionDonutChart
              data={(overview?.subscriptionDistribution || []).map((p, i) => ({
                name: p.name,
                value: p.value,
                color: ['#2FAE68', '#0B2416', '#8ff0b8', '#1f8954', '#B9CAC0'][i % 5],
              }))}
            />
          </DashCard>
        </div>

        {/* Row 3 — registrations + activity */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
          <DashCard
            className="xl:col-span-8 overflow-hidden"
            title="New gym registrations"
            subtitle="Recently onboarded facilities"
            href="/super-admin/gyms"
            padded={false}
          >
            <Table<GymData>
              dataSource={recentGyms}
              rowKey="id"
              loading={isLoading}
              pagination={false}
              scroll={{ x: 640 }}
              onRow={(gym) => ({
                onClick: () => router.push(`/super-admin/gyms/${gym.id}`),
                className: 'cursor-pointer',
              })}
              columns={[
                {
                  title: 'GYM',
                  dataIndex: 'name',
                  key: 'name',
                  render: (_, gym) => (
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary-light text-primary-dark flex items-center justify-center font-bold text-xs shrink-0">
                        {initials(gym.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-gyment-text truncate">{gym.name}</div>
                        <div className="text-[11px] text-gyment-muted truncate">
                          {gym.code} · {gym.location}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'OWNER',
                  dataIndex: 'ownerName',
                  key: 'ownerName',
                  render: (_, gym) => gym.ownerName || gym.primaryAdmin?.name || '-',
                },
                {
                  title: 'PLAN',
                  key: 'plan',
                  render: (_, gym) => gym.activeSubscription?.planName || '-',
                },
                {
                  title: 'STATUS',
                  dataIndex: 'status',
                  key: 'status',
                  render: (status) => <StatusBadge status={status} />,
                },
                {
                  title: 'REGISTERED',
                  dataIndex: 'createdAt',
                  key: 'createdAt',
                  render: (val) => new Date(val).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
                },
                {
                  title: '',
                  key: 'actions',
                  align: 'right',
                  width: 48,
                  render: () => <ChevronRight className="w-4 h-4 text-gyment-muted inline" />,
                },
              ]}
            />
          </DashCard>

          <DashCard className="xl:col-span-4" title="Recent activity" subtitle="Platform audit log">
            <div className="max-h-[420px] overflow-y-auto -mr-2 pr-2">
              <Timeline items={activity} />
            </div>
          </DashCard>
        </div>
      </motion.main>

      <AddGymModal
        open={isAddGymModalOpen}
        onClose={() => setIsAddGymModalOpen(false)}
        onSuccess={() => fetchDashboardData()}
      />
    </>
  );
}
