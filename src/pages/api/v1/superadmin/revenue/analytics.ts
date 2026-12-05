import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { resolveRange, RangeError400 } from '@/lib/reports/range';
import { revenueAnalytics } from '@/lib/reports/revenueAnalytics';

/** GET ?range=THIS_MONTH|LAST_MONTH|LAST_3|LIFETIME|CUSTOM&from=YYYY-MM&to=YYYY-MM */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  }
  try {
    const first = await adminDB.gymSubscription.findFirst({ orderBy: { createdAt: 'asc' }, select: { createdAt: true } });
    const range = resolveRange(req.query.range, new Date(), req.query.from, req.query.to, first?.createdAt);
    return res.status(200).json({ status: true, data: await revenueAnalytics(range) });
  } catch (error: any) {
    if (error instanceof RangeError400) return res.status(400).json({ status: false, message: error.message });
    LoggerInstance.error('Revenue analytics error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: 'Failed to load revenue' });
  }
}

export default withSuperAdminAuth(handler);
