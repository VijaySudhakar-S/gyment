'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BellOff, CheckCheck } from 'lucide-react';
import { NotificationItem, notificationsApi } from '@/lib/api/superadmin/notifications.api';
import { ListSkeleton } from '@/components/shared/skeletons';
import { useSuperAdmin } from '@/context/SuperAdminContext';
import { NotificationRow } from '@/components/super-admin/notifications/NotificationKit';
import { NotificationPanelProps } from '@/types/header';

/** Bell dropdown: newest unread first (falls back to latest), mark all, link to the full page. */
export const NotificationPanel: React.FC<NotificationPanelProps> = ({ isOpen, onClose }) => {
  const { unreadCount, setUnreadCount } = useSuperAdmin();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      let r = await notificationsApi.list({ status: 'unread', pageSize: 6 });
      let unread = true;
      if (r.status && r.data && r.data.total === 0) {
        r = await notificationsApi.list({ status: 'all', pageSize: 6 });
        unread = false;
      }
      if (r.status && r.data) {
        setItems(r.data.items);
        setUnreadCount(r.data.unreadCount);
        setOnlyUnread(unread);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [isOpen, load]);

  const open = async (n: NotificationItem) => {
    onClose();
    if (n.read) return;
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    try {
      const r = await notificationsApi.markAsRead(n.id);
      if (r.status && r.data) setUnreadCount(r.data.unreadCount);
    } catch {
      /* ignore */
    }
  };

  const markAll = async () => {
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    try {
      const r = await notificationsApi.markAllAsRead();
      if (r.status && r.data) setUnreadCount(r.data.unreadCount);
    } catch {
      /* ignore */
    }
  };

  if (!isOpen) return null;

  return (
    <div className="g-glass fixed inset-x-3 top-[72px] sm:absolute sm:inset-x-auto sm:top-13 sm:right-0 sm:w-[380px] border rounded-2xl shadow-[0_16px_40px_rgba(0,0,0,0.15)] z-50 overflow-hidden bg-white/95 dark:bg-[#141414]/95">
      <div className="px-4 py-3 border-b border-primary/10 flex items-center justify-between">
        <div>
          <div className="text-[14px] font-semibold text-gyment-text">Notifications</div>
          <div className="text-[11.5px] text-gyment-muted">{unreadCount > 0 ? `${unreadCount} unread` : 'You’re all caught up'}</div>
        </div>
        {unreadCount > 0 && (
          <button type="button" onClick={markAll} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12px] font-semibold text-primary-dark dark:text-primary hover:bg-primary/10 cursor-pointer">
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        )}
      </div>

      <div className="max-h-[420px] overflow-y-auto divide-y divide-primary/10">
        {loading ? (
          <div className="p-3">
            <ListSkeleton count={4} />
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 px-6 text-center">
            <BellOff className="w-7 h-7 mx-auto text-gyment-muted/60" />
            <div className="mt-2 text-[13px] font-medium text-gyment-text">No notifications yet</div>
            <div className="text-[12px] text-gyment-muted">Overdue payments, renewals and new gyms will show up here.</div>
          </div>
        ) : (
          <>
            {!onlyUnread && <div className="px-4 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-gyment-muted">Recent</div>}
            {items.map((n) => (
              <NotificationRow key={n.id} item={n} compact onOpen={open} />
            ))}
          </>
        )}
      </div>

      <Link href="/super-admin/notifications" onClick={onClose} className="block text-center py-3 border-t border-primary/10 text-[12.5px] font-semibold text-primary-dark dark:text-primary hover:bg-primary/[0.05]">
        View all notifications
      </Link>
    </div>
  );
};
