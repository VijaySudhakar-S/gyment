'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { App } from 'antd';
import { Users, UserCheck, Clock, UserX, CheckCircle2, UserPlus } from 'lucide-react';
import { useGymAdmin } from '@/context/GymAdminContext';
import { gymAdminApi } from '@/lib/api/gymadmin/gymAdmin.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { fmtRs } from '@/utils/gymAdminHelpers';
import {
  GymAdminDashboardStats,
  GymRevenuePoint,
  GymAttendancePoint,
  GymGrowthPoint,
  GymMember,
  GymPaymentRecord,
  GymSubscriptionInfo,
} from '@/types/gymAdmin';
import { GymSvgLineChart } from '@/components/gym-admin/shared/GymSvgLineChart';
import { GymSvgBarChart } from '@/components/gym-admin/shared/GymSvgBarChart';
import { GymAdvancedAnalytics } from '@/components/gym-admin/dashboard/GymAdvancedAnalytics';
import { GymExpiryAlertsTable } from '@/components/gym-admin/dashboard/GymExpiryAlertsTable';
import { GymRecentPaymentsTable } from '@/components/gym-admin/dashboard/GymRecentPaymentsTable';
import { MemberDetailDrawer } from '@/components/gym-admin/members/MemberDetailDrawer';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import {
  DashCard,
  HeroPanel,
  MetricTile,
  MetricTileSkeleton,
  dashItem,
  dashStagger,
  greetingFor,
  todayLabel,
} from '@/components/shared/DashboardKit';

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <motion.div variants={dashItem} className="pt-2">
      <h2 className="m-0 text-[17px] font-semibold tracking-[-0.015em] text-gyment-text dark:text-white">{title}</h2>
      <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">{subtitle}</p>
    </motion.div>
  );
}

export default function GymAdminDashboardPage() {
  const { selectedBranch, gymName } = useGymAdmin();
  const { message } = App.useApp();

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [stats, setStats] = useState<GymAdminDashboardStats | null>(null);
  const [revenueTrend, setRevenueTrend] = useState<GymRevenuePoint[]>([]);
  const [attendanceTrend, setAttendanceTrend] = useState<GymAttendancePoint[]>([]);
  const [growthTrend, setGrowthTrend] = useState<GymGrowthPoint[]>([]);
  const [expiringMembers, setExpiringMembers] = useState<GymMember[]>([]);
  const [recentPayments, setRecentPayments] = useState<GymPaymentRecord[]>([]);
  const [subscription, setSubscription] = useState<GymSubscriptionInfo | null>(null);

  // Selected member for detail drawer
  const [selectedMember, setSelectedMember] = useState<GymMember | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  const fetchDashboardData = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await gymAdminApi.getDashboard(selectedBranch);
      if (res && res.data) {
        setStats(res.data.stats || null);
        setRevenueTrend(res.data.revenueTrend || []);
        setAttendanceTrend(res.data.attendanceTrend || []);
        setGrowthTrend(res.data.growthTrend || []);
        setExpiringMembers(res.data.expiringMembers || []);
        setRecentPayments(res.data.recentPayments || []);
        setSubscription(res.data.subscription || null);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedBranch]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleViewMember = (member: GymMember) => {
    setSelectedMember(member);
    setIsDrawerOpen(true);
  };

  const handleRenewMember = async (id: string | number) => {
    try {
      await gymAdminApi.quickRenewMember(id);
      message.success('Member subscription renewed successfully');
      fetchDashboardData();
    } catch (err) {
      message.error('Failed to renew member subscription');
    }
  };

  const revenueValues = revenueTrend.map((r) => r.amount);
  const revenueLabels = revenueTrend.map((r) => r.label);

  const attendanceValues = attendanceTrend.map((a) => a.visits);
  const attendanceLabels = attendanceTrend.map((a) => a.label);

  // localStorage is only available after mount
  const [firstName, setFirstName] = useState('');
  useEffect(() => {
    setFirstName((tokenStorage.getUser<{ name?: string }>()?.name || '').split(' ')[0]);
  }, []);

  const showSkeleton = isLoading && !stats;

  return (
    <>
      <GymAdminTopbar
        title={firstName ? `${greetingFor()}, ${firstName}` : 'Dashboard'}
        subtitle={`${todayLabel()}${gymName ? ` · ${gymName}` : ''}`}
      />

      <motion.main
        variants={dashStagger}
        initial="hidden"
        animate="show"
        className="w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8 space-y-4 sm:space-y-5"
      >
        {/* Row 1 — today hero + member tiles */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
          <HeroPanel
            className="xl:col-span-5"
            loading={showSkeleton}
            eyebrow="Today's collections"
            value={fmtRs(stats?.todayRevenue ?? 0)}
            caption={`${stats?.todayAttendance ?? 0} check-in${stats?.todayAttendance === 1 ? '' : 's'} today`}
            cta={{ label: 'Payments', href: '/gym-admin/payments' }}
            stats={[
              { label: 'This month', value: fmtRs(stats?.monthlyRevenue ?? 0) },
              { label: 'Active members', value: stats?.activeMembers ?? 0 },
              { label: 'New (30 days)', value: stats?.newMembers30d ?? 0 },
            ]}
          />

          <motion.div variants={dashStagger} className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {showSkeleton || !stats ? (
              Array.from({ length: 6 }).map((_, i) => <MetricTileSkeleton key={i} />)
            ) : (
              <>
                <MetricTile label="Total members" value={stats.totalMembers} hint={stats.totalMembersDelta || 'All registered'} icon={Users} tone="neutral" href="/gym-admin/members" />
                <MetricTile label="Active members" value={stats.activeMembers} hint={stats.activeMembersDelta || 'Subscribed now'} icon={UserCheck} tone="green" href="/gym-admin/members" />
                <MetricTile
                  label="Expiring soon"
                  value={stats.expiringSoon}
                  hint={stats.expiringSoonDelta || 'Needs follow-up'}
                  icon={Clock}
                  tone={stats.expiringSoon > 0 ? 'amber' : 'neutral'}
                  href="/gym-admin/members"
                />
                <MetricTile
                  label="Expired"
                  value={stats.expired}
                  hint={stats.expiredDelta || 'Renewal opportunity'}
                  icon={UserX}
                  tone={stats.expired > 0 ? 'red' : 'neutral'}
                  href="/gym-admin/members"
                />
                <MetricTile label="Check-ins today" value={stats.todayAttendance} hint={stats.attendanceDelta || 'Checked in today'} icon={CheckCircle2} tone="blue" href="/gym-admin/attendance" />
                <MetricTile label="New members" value={stats.newMembers30d} hint={stats.newMembersDelta || 'Last 30 days'} icon={UserPlus} tone="green" href="/gym-admin/members" />
              </>
            )}
          </motion.div>
        </div>

        {/* Row 2 — trends */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          <DashCard className="lg:col-span-7" title="Revenue trend" subtitle="Last 6 months" href="/gym-admin/payments">
            <GymSvgLineChart data={revenueValues} labels={revenueLabels} color="#2FAE68" height={200} isCurrency />
          </DashCard>
          <DashCard className="lg:col-span-5" title="Attendance" subtitle="Last 7 days" href="/gym-admin/attendance">
            <GymSvgBarChart data={attendanceValues} labels={attendanceLabels} color="#2FAE68" height={200} />
          </DashCard>
        </div>

        {/* Row 3 — analytics (plan gated inside the component) */}
        <SectionTitle title="Membership health" subtitle="Status breakdown and growth over time" />
        <motion.div variants={dashItem}>
          <GymAdvancedAnalytics stats={stats} growthTrend={growthTrend} />
        </motion.div>

        {/* Row 4 — follow-ups */}
        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4 sm:gap-5">
          <motion.div variants={dashItem} className="min-w-0 space-y-3">
            <SectionTitle title="Expiry alerts" subtitle="Members needing renewal follow-up" />
            <GymExpiryAlertsTable members={expiringMembers} onViewMember={handleViewMember} onRenewMember={handleRenewMember} />
          </motion.div>
          <motion.div variants={dashItem} className="min-w-0 space-y-3">
            <SectionTitle title="Recent payments" subtitle="Latest collections across the gym" />
            <GymRecentPaymentsTable payments={recentPayments} />
          </motion.div>
        </div>
      </motion.main>

      <MemberDetailDrawer
        member={selectedMember}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onRenew={handleRenewMember}
      />
    </>
  );
}
