import { revenueSnapshot } from '@/lib/billing/revenue';
import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { GymSubscriptionStatus } from '@adminDB/index';
import { DASHBOARD } from '@responseMessages/superadmin';
import { HttpError } from '@errors/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { DashboardOverviewDTO, PlanDistributionItem } from '@interface/dashboard';
import { GymResponseDTO } from '@interface/gym';
import { demoGymIds } from '@/lib/demo/ids';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({
      status: false,
      message: `Method ${req.method} Not Allowed`,
    });
  }

  try {
    const now = new Date();
    const [plans, recentGymsRaw] = await Promise.all([
      adminDB.plan.findMany({ orderBy: { sortOrder: 'asc' } }),
      adminDB.gym.findMany({
        where: { id: { notIn: await demoGymIds() } },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          subscriptions: {
            where: { status: { in: [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL, GymSubscriptionStatus.PAST_DUE] }, startDate: { lte: now } },
            include: { plan: true },
            orderBy: { startDate: 'desc' },
            take: 1,
          },
          users: { where: { isPrimary: true }, include: { user: true }, take: 1 },
        },
      }),
    ]);

    // Same definitions as the Revenue page: MRR from current periods, revenue = payments collected
    const snap = await revenueSnapshot(now);

    // Recent Gyms formatted
    const recentGyms: GymResponseDTO[] = recentGymsRaw.map((gym: any) => {
      const activeSub = gym.subscriptions && gym.subscriptions.length > 0 ? gym.subscriptions[0] : null;
      const primaryUser = gym.users && gym.users.length > 0 ? gym.users[0]?.user : null;

      return {
        id: gym.id,
        code: gym.code,
        schemaName: gym.schemaName,
        name: gym.name,
        location: gym.location,
        address: gym.address ?? null,
        city: gym.city ?? null,
        state: gym.state ?? null,
        country: gym.country ?? 'India',
        pincode: gym.pincode ?? null,
        contactEmail: gym.contactEmail ?? primaryUser?.email ?? null,
        contactPhone: gym.contactPhone ?? primaryUser?.phone ?? null,
        ownerName: gym.ownerName ?? primaryUser?.name ?? null,
        ownerPhone: gym.ownerPhone ?? primaryUser?.phone ?? null,
        status: gym.status,
        activeSubscription: activeSub
          ? {
              id: activeSub.id,
              planId: activeSub.planId,
              planName: activeSub.plan?.name || '',
              billingCycle: activeSub.billingCycle,
              status: activeSub.status,
              price: Number(activeSub.price),
              startDate: new Date(activeSub.startDate),
              renewalDate: new Date(activeSub.renewalDate),
            }
          : null,
        primaryAdmin: primaryUser
          ? {
              id: primaryUser.id,
              name: primaryUser.name,
              email: primaryUser.email,
              phone: primaryUser.phone,
            }
          : null,
        createdAt: new Date(gym.createdAt),
        updatedAt: new Date(gym.updatedAt),
      };
    });

    // Plan distribution for donut chart
    const subscriptionDistribution: PlanDistributionItem[] = plans.map(p => {
      const count = snap.planBreakdown.find((b: any) => b.planId === p.id)?.activeGymsCount ?? 0;
      return {
        name: p.name,
        value: count,
      };
    });

    // Monthly revenue trend for chart (past 6 months)
    const labels: string[] = [];
    const revenueData: number[] = [];

    for (const m of snap.monthly) {
      labels.push(m.label);
      revenueData.push(m.collected);
    }

    const data: DashboardOverviewDTO = {
      recentGyms,
      subscriptionDistribution,
      revenueTrends: {
        labels,
        data: revenueData,
      },
    };

    return res.status(200).json({
      status: true,
      message: DASHBOARD.SUCCESS.FETCHED,
      data,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin get dashboard error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || DASHBOARD.ERROR.FETCH_FAILED,
    });
  }
}

export default withSuperAdminAuth(handler);
