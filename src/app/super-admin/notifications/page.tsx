'use client';

import React, { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { App, Pagination } from 'antd';
import { motion } from 'framer-motion';
import { BellOff, CheckCheck, RefreshCw } from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { ListSkeleton } from '@/components/shared/skeletons';
import { PanelTabs } from '@/components/super-admin/analytics/AnalyticsKit';
import { NotificationRow, dayGroup } from '@/components/super-admin/notifications/NotificationKit';
import { useSuperAdmin } from '@/context/SuperAdminContext';
import { notificationsApi, type NotificationItem, type NotificationsResponseData } from '@/lib/api/superadmin/notifications.api';
import type { NotifStatusFilter, NotifCategoryFilter } from '@/types/superAdminUi';


export default function NotificationsPage() {
  const { message } = App.useApp();
  const { setUnreadCount } = useSuperAdmin();
  const [status, setStatus] = useState<NotifStatusFilter>('all');
  const [category, setCategory] = useState<NotifCategoryFilter>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const {
    data,
    loading,
    error,
    reload: load,
    setData: update,
  } = useApi(() => notificationsApi.list({ status, category, page, pageSize }), [status, category, page, pageSize], (d) => {
    setUnreadCount(d.unreadCount);
    if (d.page !== page) setPage(d.page);
  });
  const failed = !!error && !data;
  const setData = (fn: (d: NotificationsResponseData | null) => NotificationsResponseData | null) => update(fn);

  const patch = (id: string, read: boolean) =>
    setData((d) => (d ? { ...d, items: d.items.map((x) => (x.id === id ? { ...x, read } : x)) } : d));

  const open = async (n: NotificationItem) => {
    if (n.read) return;
    patch(n.id, true);
    try {
      const r = await notificationsApi.markAsRead(n.id);
      if (r.status && r.data) setUnreadCount(r.data.unreadCount);
    } catch {
      patch(n.id, false);
    }
  };

  const toggle = async (n: NotificationItem) => {
    patch(n.id, !n.read);
    try {
      const r = n.read ? await notificationsApi.markAsUnread(n.id) : await notificationsApi.markAsRead(n.id);
      if (r.status && r.data) {
        setUnreadCount(r.data.unreadCount);
        setData((d) => (d ? { ...d, unreadCount: r.data!.unreadCount } : d));
      }
      if (status === 'unread' && !n.read) load();
    } catch {
      patch(n.id, n.read);
      message.error('Could not update. Please try again.');
    }
  };

  const markAll = async () => {
    try {
      const r = await notificationsApi.markAllAsRead();
      if (r.status) {
        message.success(r.data?.updated ? `Marked ${r.data.updated} as read` : 'Everything is already read');
        setUnreadCount(0);
        if (status === 'unread') setPage(1);
        load();
      }
    } catch {
      message.error('Could not mark all as read.');
    }
  };

  const unread = data?.unreadCount ?? 0;
  const items = data?.items ?? [];
  const groups: { label: string; rows: NotificationItem[] }[] = [];
  for (const n of items) {
    const g = n.severity === 'urgent' || n.severity === 'warning' ? 'Needs action' : dayGroup(n.at);
    const last = groups[groups.length - 1];
    if (last && last.label === g) last.rows.push(n);
    else groups.push({ label: g, rows: [n] });
  }
  const from = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? Math.min(data.total, data.page * data.pageSize) : 0;

  const emptyText =
    status === 'unread'
      ? { title: 'You’re all caught up 🎉', sub: 'No unread notifications. Switch to “All” to see older ones.' }
      : category === 'billing'
        ? { title: 'No billing notifications', sub: 'Overdue payments, renewals and payments received show up here.' }
        : category === 'gyms'
          ? { title: 'No gym notifications', sub: 'New gyms, trials ending and suspensions show up here.' }
          : { title: 'No notifications yet', sub: 'We’ll let you know when something needs your attention.' };

  return (
    <>
      <Topbar
        title="Notifications"
        subtitle="Payments, renewals and gym changes that need your attention."
        actions={
          <button
            type="button"
            onClick={markAll}
            disabled={unread === 0}
            className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center gap-2 cursor-pointer hover:border-primary/40 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-4 h-4" /> <span className="hidden sm:inline">Mark all as read</span>
          </button>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full max-w-[920px] px-4 sm:px-6 lg:px-8 pt-1 pb-10 space-y-4">
        {/* Filters */}
        <motion.div variants={dashItem} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <PanelTabs<NotifStatusFilter>
            id="notif-status"
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            tabs={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: unread ? `Unread (${unread})` : 'Unread' },
            ]}
          />
          <PanelTabs<NotifCategoryFilter>
            id="notif-cat"
            value={category}
            onChange={(v) => {
              setCategory(v);
              setPage(1);
            }}
            tabs={[
              { value: 'all', label: `Everything${data ? ` · ${data.counts.all}` : ''}` },
              { value: 'billing', label: `Billing${data ? ` · ${data.counts.billing}` : ''}` },
              { value: 'gyms', label: `Gyms${data ? ` · ${data.counts.gyms}` : ''}` },
            ]}
          />
        </motion.div>

        {/* List */}
        <motion.section variants={dashItem} className={`g-card p-0 overflow-hidden transition-opacity ${loading && data ? 'opacity-60' : ''}`}>
          {loading && !data ? (
            <div className="p-4">
              <ListSkeleton count={6} />
            </div>
          ) : failed ? (
            <div className="py-14 text-center">
              <div className="text-[14px] font-medium text-gyment-text">Couldn’t load notifications</div>
              <button type="button" onClick={load} className="mt-3 inline-flex items-center gap-2 h-9 px-4 rounded-full bg-primary text-white text-[13px] font-semibold cursor-pointer">
                <RefreshCw className="w-4 h-4" /> Try again
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <BellOff className="w-9 h-9 mx-auto text-gyment-muted/50" />
              <div className="mt-3 text-[15px] font-semibold text-gyment-text">{emptyText.title}</div>
              <div className="mt-1 text-[13px] text-gyment-muted">{emptyText.sub}</div>
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.label}>
                <div className="px-4 sm:px-5 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-gyment-muted">{g.label}</div>
                <div className="divide-y divide-primary/10 border-t border-primary/10">
                  {g.rows.map((n) => (
                    <NotificationRow key={n.id} item={n} onOpen={open} onToggleRead={toggle} />
                  ))}
                </div>
              </div>
            ))
          )}

          {data && data.total > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-primary/10">
              <span className="text-[12.5px] text-gyment-muted">
                Showing {from}–{to} of {data.total}
              </span>
              <Pagination
                size="small"
                current={data.page}
                pageSize={pageSize}
                total={data.total}
                showSizeChanger
                pageSizeOptions={[10, 20, 50]}
                onChange={(p, ps) => {
                  if (ps !== pageSize) {
                    setPageSize(ps);
                    setPage(1);
                  } else setPage(p);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                hideOnSinglePage={false}
              />
            </div>
          )}
        </motion.section>

        <motion.p variants={dashItem} className="m-0 text-center text-[12px] text-gyment-muted">
          Problems like overdue payments stay here until they’re fixed. Payments and new gyms are kept for 30 days.
        </motion.p>
      </motion.main>
    </>
  );
}
