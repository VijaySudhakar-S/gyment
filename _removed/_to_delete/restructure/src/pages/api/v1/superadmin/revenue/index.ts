import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { GymSubscriptionStatus } from '@adminDB/index';
import { revenueSnapshot, UPGRADED_TO_NOTE } from '@/lib/billing/revenue';
import { REVENUE } from '@responseMessages/superadmin';
import { HttpError } from '@errors/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { MonthlyTrendItem, PlanRevenueItem } from '@interface/revenue';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({
      status: false,
      message: `Method ${req.method} Not Allowed`,
    });
  }

  try {
    const snap = await revenueSnapshot();
    const since = snap.monthly[0].start;
    const [gymsCreated, cancellations] = await Promise.all([
      adminDB.gym.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      adminDB.gymSubscription.findMany({
        where: { status: GymSubscriptionStatus.CANCELLED, updatedAt: { gte: since }, OR: [{ notes: null }, { NOT: { notes: { contains: UPGRADED_TO_NOTE } } }] },
        select: { updatedAt: true },
      }),
    ]);
    const inMonth = (d: Date, i: number) => d >= snap.monthly[i].start && (i === 5 || d < snap.monthly[i + 1].start);

    const monthlyTrends: MonthlyTrendItem[] = snap.monthly.map((m, i) => ({
      month: m.label,
      revenue: m.collected,
      newSubscriptions: gymsCreated.filter((g) => inMonth(g.createdAt, i)).length,
      cancelledSubscriptions: cancellations.filter((c) => inMonth(c.updatedAt, i)).length,
    }));

    const data = {
      monthlyRecurringRevenue: snap.mrr,
      totalSubscriptionRevenue: snap.collectedAllTime,
      averageRevenuePerGym: snap.arpg,
      activePayingGyms: snap.payingGyms,
      newPaidSubscriptions30Days: snap.newGyms30,
      cancelledSubscriptions30Days: snap.cancelled30,
      collectedThisMonth: snap.collectedThisMonth,
      outstanding: snap.outstanding,
      monthlyTrends,
      planBreakdown: snap.planBreakdown as PlanRevenueItem[],
    };

    return res.status(200).json({
      status: true,
      message: REVENUE.SUCCESS.FETCHED,
      data,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin get revenue metrics error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || REVENUE.ERROR.FETCH_FAILED,
    });
  }
}

export default withSuperAdminAuth(handler);
