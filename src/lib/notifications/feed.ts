/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types for the billing models are loose until `prisma generate` is re-run */
/**
 * Super-admin notification feed.
 *
 * Notifications are DERIVED from live data (no queue, no email/SMS — nothing to pay for):
 *  - "condition" items (overdue, grace, renewal due, trial ending) stay while the condition is true
 *  - "event" items (payment received, new gym, gym suspended) are kept for RETENTION_DAYS
 * Each item has a stable id, so read state is stored per admin in ReadNotification as `${adminId}|${itemId}`.
 */
import { adminDB } from '@/lib/db/prisma';
import { getBillingConfig } from '@/lib/billing/service';

const db = adminDB as any;
const DAY = 86_400_000;
export const RETENTION_DAYS = 30;
const TRIAL_WARN_DAYS = 3;

import type { NotificationFeedItem as FeedItem } from '@/types/notification';
export type { FeedItem };

const money = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
/** Start of today in India time. */
const istTodayStart = (now: Date) => {
  const ist = new Date(now.getTime() + 330 * 60_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 330 * 60_000);
};

export async function buildFeed(now = new Date()): Promise<FeedItem[]> {
  const cfg = await getBillingConfig();
  const since = new Date(now.getTime() - RETENTION_DAYS * DAY);
  const today = istTodayStart(now);
  const dueSoonUntil = new Date(now.getTime() + cfg.dueSoonDays * DAY);

  const [live, unpaid, payments, newGyms, suspended, applications] = await Promise.all([
    db.gymSubscription.findMany({
      where: { status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] } },
      select: { id: true, gymId: true, status: true, startDate: true, renewalDate: true, price: true, plan: { select: { name: true } }, gym: { select: { name: true } } },
    }),
    db.gymSubscription.findMany({
      where: { status: { not: 'CANCELLED' }, paymentStatus: { in: ['PENDING', 'PARTIAL'] }, dueDate: { lte: now }, invoiceNo: { not: null } },
      select: { id: true, gymId: true, dueDate: true, price: true, amountPaid: true, invoiceNo: true, plan: { select: { name: true } }, gym: { select: { name: true } } },
    }),
    db.subscriptionPayment.findMany({
      where: { status: 'CAPTURED', createdAt: { gte: since } },
      select: { id: true, gymId: true, amount: true, method: true, receiptNo: true, createdAt: true, subscription: { select: { gym: { select: { name: true } } } } },
    }),
    db.gym.findMany({ where: { createdAt: { gte: since } }, select: { id: true, name: true, city: true, location: true, createdAt: true, meta: true, ownerName: true, ownerPhone: true } }),
    db.gym.findMany({ where: { status: 'SUSPENDED', updatedAt: { gte: since } }, select: { id: true, name: true, updatedAt: true } }),
    // partner applications waiting for a decision (stay until approved / rejected)
    db.dealer.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, name: true, phone: true, city: true, createdAt: true } }),
  ]);

  const items: FeedItem[] = [];
  const push = (i: FeedItem) => {
    if (new Date(i.at).getTime() <= now.getTime()) items.push(i);
  };

  // Latest live period per gym (a renewal reminder only makes sense when nothing is queued after it)
  const latestEnd = new Map<string, number>();
  for (const s of live) latestEnd.set(s.gymId, Math.max(latestEnd.get(s.gymId) ?? 0, new Date(s.renewalDate).getTime()));

  for (const s of unpaid) {
    const owed = Math.max(0, Number(s.price) - Number(s.amountPaid));
    if (owed <= 0) continue;
    const late = new Date(s.dueDate) < today;
    push({
      id: `overdue:${s.id}`,
      kind: 'OVERDUE',
      category: 'billing',
      severity: late ? 'urgent' : 'warning',
      title: late ? 'Payment overdue' : 'Payment due today',
      message: `${s.gym?.name ?? 'A gym'} owes ${money(owed)} for ${s.plan?.name ?? 'their plan'} (invoice ${s.invoiceNo}, due ${day(new Date(s.dueDate))}).`,
      at: new Date(s.dueDate).toISOString(),
      gymId: s.gymId,
      gymName: s.gym?.name ?? null,
      href: `/super-admin/gyms/${s.gymId}#billing`,
      amount: owed,
    });
  }

  for (const s of live) {
    const end = new Date(s.renewalDate);
    const name = s.gym?.name ?? 'A gym';
    if (s.status === 'PAST_DUE') {
      const suspendOn = new Date(end.getTime() + cfg.graceDays * DAY);
      push({
        id: `grace:${s.id}`,
        kind: 'GRACE',
        category: 'billing',
        severity: 'urgent',
        title: 'Plan ended — in grace period',
        message: `${name}'s ${s.plan?.name ?? ''} plan ended on ${day(end)}. They will be suspended on ${day(suspendOn)} unless they renew.`,
        at: end.toISOString(),
        gymId: s.gymId,
        gymName: s.gym?.name ?? null,
        href: `/super-admin/gyms/${s.gymId}#billing`,
        amount: Number(s.price),
      });
      continue;
    }
    const isLatest = latestEnd.get(s.gymId) === end.getTime();
    if (!isLatest || end < now || end > dueSoonUntil || new Date(s.startDate) > now) continue;
    if (s.status === 'TRIAL') {
      if (end.getTime() - now.getTime() > TRIAL_WARN_DAYS * DAY) continue;
      push({
        id: `trial:${s.id}`,
        kind: 'TRIAL_ENDING',
        category: 'gyms',
        severity: 'warning',
        title: 'Trial ending soon',
        message: `${name}'s free trial ends on ${day(end)}. Call them to convert to a paid plan.`,
        at: new Date(end.getTime() - TRIAL_WARN_DAYS * DAY).toISOString(),
        gymId: s.gymId,
        gymName: s.gym?.name ?? null,
        href: `/super-admin/gyms/${s.gymId}`,
        amount: null,
      });
    } else {
      push({
        id: `due:${s.id}`,
        kind: 'RENEWAL_DUE',
        category: 'billing',
        severity: 'warning',
        title: 'Renewal due soon',
        message: `${name}'s ${s.plan?.name ?? ''} plan renews on ${day(end)} (${money(Number(s.price))}).`,
        at: new Date(end.getTime() - cfg.dueSoonDays * DAY).toISOString(),
        gymId: s.gymId,
        gymName: s.gym?.name ?? null,
        href: `/super-admin/gyms/${s.gymId}#billing`,
        amount: Number(s.price),
      });
    }
  }

  for (const g of suspended) {
    push({
      id: `suspended:${g.id}:${new Date(g.updatedAt).getTime()}`,
      kind: 'SUSPENDED',
      category: 'gyms',
      severity: 'urgent',
      title: 'Gym suspended',
      message: `${g.name} is suspended. Their staff and members cannot log in until the plan is renewed.`,
      at: new Date(g.updatedAt).toISOString(),
      gymId: g.id,
      gymName: g.name,
      href: `/super-admin/gyms/${g.id}`,
      amount: null,
    });
  }

  for (const p of payments) {
    push({
      id: `payment:${p.id}`,
      kind: 'PAYMENT',
      category: 'billing',
      severity: 'success',
      title: 'Payment received',
      message: `${money(Number(p.amount))} from ${p.subscription?.gym?.name ?? 'a gym'} · receipt ${p.receiptNo}.`,
      at: new Date(p.createdAt).toISOString(),
      gymId: p.gymId,
      gymName: p.subscription?.gym?.name ?? null,
      href: `/super-admin/gyms/${p.gymId}#billing`,
      amount: Number(p.amount),
    });
  }

  for (const d of applications) {
    push({
      id: `partner-app:${d.id}`,
      kind: 'PARTNER_APPLICATION',
      category: 'gyms',
      severity: 'warning',
      title: 'New partner application',
      message: `${d.name} (${d.city}, ${d.phone}) wants to become a partner. Call them, then approve or reject.`,
      at: new Date(d.createdAt).toISOString(),
      gymId: null,
      gymName: null,
      href: `/super-admin/dealers/${d.id}`,
      amount: null,
    });
  }

  for (const g of newGyms) {
    const self = (g.meta as { source?: string } | null)?.source === 'self_signup';
    const where = g.city || g.location ? ` (${g.city || g.location})` : '';
    push({
      id: `newgym:${g.id}`,
      kind: 'NEW_GYM',
      category: 'gyms',
      // a self signup is a lead to follow up — make it stand out
      severity: self ? 'warning' : 'info',
      title: self ? 'New gym signed up' : 'New gym added',
      message: self
        ? `${g.name}${where} started a free trial${g.ownerName ? ` — ${g.ownerName}${g.ownerPhone ? `, ${g.ownerPhone}` : ''}` : ''}. Say hello and help them get set up.`
        : `${g.name}${where} joined Gyment.`,
      at: new Date(g.createdAt).toISOString(),
      gymId: g.id,
      gymName: g.name,
      href: `/super-admin/gyms/${g.id}`,
      amount: null,
    });
  }

  // Things that need action first (urgent, then soon), then everything else newest-first
  const rank = (i: FeedItem) => (i.severity === 'urgent' ? 0 : i.severity === 'warning' ? 1 : 2);
  return items.sort((a, b) => rank(a) - rank(b) || (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id.localeCompare(b.id)));
}

/** Read ids for one admin. Stored as `${adminId}|${itemId}`. */
export async function readSet(adminId: string): Promise<Set<string>> {
  const prefix = `${adminId}|`;
  const rows = await db.readNotification.findMany({ where: { id: { startsWith: prefix } }, select: { id: true } });
  return new Set(rows.map((r: { id: string }) => r.id.slice(prefix.length)));
}

export const readKey = (adminId: string, itemId: string) => `${adminId}|${itemId}`;
