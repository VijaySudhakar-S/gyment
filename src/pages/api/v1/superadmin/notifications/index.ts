/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types are loose until `prisma generate` is re-run */
import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { actorId } from '@/lib/billing/http';
import { buildFeed, readKey, readSet, type FeedItem } from '@/lib/notifications/feed';

const db = adminDB as any;
const MAX_IDS = 200;

function intParam(v: unknown, def: number, min: number, max: number) {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : def;
}
const pick = <T extends string>(v: unknown, allowed: readonly T[], def: T): T => (allowed.includes(v as T) ? (v as T) : def);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const adminId = actorId(req);
  if (!adminId) return res.status(401).json({ status: false, message: 'Unauthorized' });

  try {
    if (req.method === 'GET') {
      const [feed, read] = await Promise.all([buildFeed(), readSet(adminId)]);
      const withRead = feed.map((n) => ({ ...n, read: read.has(n.id) }));
      const unreadCount = withRead.filter((n) => !n.read).length;

      if (req.query.countOnly === '1') {
        // also feeds the "Partners" menu badge
        const pendingPartners = await db.dealer.count({ where: { status: 'PENDING' } });
        return res.status(200).json({ status: true, data: { unreadCount, pendingPartners } });
      }

      const status = pick(req.query.status, ['all', 'unread'] as const, 'all');
      const category = pick(req.query.category, ['all', 'billing', 'gyms'] as const, 'all');
      const pageSize = intParam(req.query.pageSize, 20, 1, 50);

      const byStatus = status === 'unread' ? withRead.filter((n) => !n.read) : withRead;
      const counts = {
        all: byStatus.length,
        billing: byStatus.filter((n) => n.category === 'billing').length,
        gyms: byStatus.filter((n) => n.category === 'gyms').length,
      };
      const filtered = category === 'all' ? byStatus : byStatus.filter((n) => n.category === category);
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(intParam(req.query.page, 1, 1, 10_000), totalPages);
      const items = filtered.slice((page - 1) * pageSize, page * pageSize);

      return res.status(200).json({ status: true, message: 'Notifications fetched', data: { items, page, pageSize, total, totalPages, unreadCount, counts } });
    }

    if (req.method === 'POST') {
      const { id, ids, all, read = true } = req.body || {};
      let targets: string[] = [];

      if (all === true) {
        const [feed, readIds] = await Promise.all([buildFeed(), readSet(adminId)]);
        targets = feed.filter((n: FeedItem) => !readIds.has(n.id)).map((n) => n.id);
      } else if (typeof id === 'string' && id.length > 0 && id.length <= 200) {
        targets = [id];
      } else if (Array.isArray(ids) && ids.length > 0 && ids.length <= MAX_IDS && ids.every((x) => typeof x === 'string' && x.length > 0 && x.length <= 200)) {
        targets = ids;
      } else {
        return res.status(400).json({ status: false, message: 'Send an id, a list of ids, or all=true.' });
      }

      if (read === false) {
        await db.readNotification.deleteMany({ where: { id: { in: targets.map((t) => readKey(adminId, t)) } } });
      } else if (targets.length) {
        await db.readNotification.createMany({ data: targets.map((t) => ({ id: readKey(adminId, t) })), skipDuplicates: true });
      }

      // Housekeeping: drop read marks older than 90 days (their items have aged out of the feed)
      if (all === true) {
        await db.readNotification.deleteMany({ where: { id: { startsWith: `${adminId}|` }, readAt: { lt: new Date(Date.now() - 90 * 86_400_000) } } });
      }

      const [feedNow, readNow] = await Promise.all([buildFeed(), readSet(adminId)]);
      const unreadCount = feedNow.filter((n) => !readNow.has(n.id)).length;
      return res.status(200).json({ status: true, message: read === false ? 'Marked as unread' : 'Marked as read', data: { updated: targets.length, unreadCount } });
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin notifications error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: 'Could not load notifications. Please try again.' });
  }
}

export default withSuperAdminAuth(handler);
