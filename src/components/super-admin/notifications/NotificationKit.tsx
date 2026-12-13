'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, BadgeIndianRupee, Ban, CalendarClock, Check, ChevronRight, Clock, Handshake, Hourglass, Sparkles, type LucideIcon } from 'lucide-react';
import { timeAgo } from '@/lib/formatters';
import type { NotificationItem, NotificationKind, NotificationSeverity } from '@/types/notification';

const KIND_ICON: Record<NotificationKind, LucideIcon> = {
  OVERDUE: AlertTriangle,
  GRACE: Hourglass,
  SUSPENDED: Ban,
  RENEWAL_DUE: CalendarClock,
  TRIAL_ENDING: Clock,
  PAYMENT: BadgeIndianRupee,
  NEW_GYM: Sparkles,
  PARTNER_APPLICATION: Handshake,
};

const SEVERITY: Record<NotificationSeverity, { icon: string; label: string; chip: string }> = {
  urgent: { icon: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300', label: 'Urgent', chip: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300' },
  warning: { icon: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300', label: 'Soon', chip: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' },
  info: { icon: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300', label: 'Info', chip: 'bg-sky-50 text-sky-700' },
  success: { icon: 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary', label: 'Done', chip: 'bg-primary-light text-primary-dark' },
};

export { timeAgo, dayGroup } from '@/lib/formatters';

export function NotificationRow({
  item,
  compact = false,
  onOpen,
  onToggleRead,
}: {
  item: NotificationItem;
  compact?: boolean;
  onOpen: (n: NotificationItem) => void;
  onToggleRead?: (n: NotificationItem) => void;
}) {
  const Icon = KIND_ICON[item.kind] ?? Sparkles;
  const sev = SEVERITY[item.severity];
  const body = (
    <>
      <span className={`relative ${compact ? 'w-9 h-9' : 'w-10 h-10'} rounded-xl flex items-center justify-center shrink-0 ${sev.icon}`}>
        <Icon className="w-[18px] h-[18px]" />
        {!item.read && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-white dark:ring-[#141414]" aria-label="Unread" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={`truncate ${compact ? 'text-[13px]' : 'text-[14px]'} ${item.read ? 'font-medium text-gyment-text/80' : 'font-semibold text-gyment-text'}`}>{item.title}</span>
          {!compact && item.severity === 'urgent' && <span className={`hidden sm:inline-flex h-5 px-2 rounded-full text-[10.5px] font-semibold items-center ${sev.chip}`}>{sev.label}</span>}
        </span>
        <span className={`block mt-0.5 ${compact ? 'text-[12px] line-clamp-2' : 'text-[13px]'} leading-snug ${item.read ? 'text-gyment-muted' : 'text-gyment-text/75'}`}>{item.message}</span>
        <span className="block mt-1 text-[11.5px] text-gyment-muted">{timeAgo(item.at)}</span>
      </span>
      {item.href && <ChevronRight className="w-4 h-4 mt-3 text-gyment-muted/50 group-hover:text-primary shrink-0" />}
    </>
  );

  return (
    <div className={`group relative flex items-start gap-3 ${compact ? 'px-4 py-3' : 'px-4 sm:px-5 py-4'} transition-colors ${item.read ? 'hover:bg-primary/[0.03]' : 'bg-primary/[0.045] hover:bg-primary/[0.07]'}`}>
      {item.href ? (
        <Link href={item.href} onClick={() => onOpen(item)} className="flex items-start gap-3 flex-1 min-w-0">
          {body}
        </Link>
      ) : (
        <button type="button" onClick={() => onOpen(item)} className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer">
          {body}
        </button>
      )}
      {onToggleRead && (
        <button
          type="button"
          onClick={() => onToggleRead(item)}
          title={item.read ? 'Mark as unread' : 'Mark as read'}
          aria-label={item.read ? 'Mark as unread' : 'Mark as read'}
          className="shrink-0 mt-1.5 w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-primary-dark hover:bg-primary/10 cursor-pointer sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity"
        >
          {item.read ? <span className="w-2.5 h-2.5 rounded-full border-2 border-current" /> : <Check className="w-4 h-4" />}
        </button>
      )}
    </div>
  );
}
