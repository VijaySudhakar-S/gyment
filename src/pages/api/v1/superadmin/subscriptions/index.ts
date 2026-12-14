import { invoiceView, getBillingConfig } from '@/lib/billing/service';
import { billingFlag, istDay } from '@/lib/billing/rules';
import type { NextApiRequest, NextApiResponse } from 'next';
import { clearEntitlementsCache } from '@helpers/entitlements';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { SUBSCRIPTION } from '@responseMessages/superadmin';
import { HttpError } from '@errors/index';
import { GymSubscriptionStatus } from '@adminDB/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { GymSubscriptionResponseDTO, SubscriptionKPIsDTO } from '@interface/subscription';
import { demoGymIds } from '@/lib/demo/ids';

function formatSubscription(sub: any): GymSubscriptionResponseDTO {
  return {
    id: sub.id,
    gymId: sub.gymId,
    gymName: sub.gym?.name || '',
    gymCode: sub.gym?.code || '',
    ownerName: sub.gym?.ownerName || null,
    contactEmail: sub.gym?.contactEmail || null,
    contactPhone: sub.gym?.contactPhone || null,
    planId: sub.planId,
    planName: sub.plan?.name || '',
    billingCycle: sub.billingCycle,
    status: sub.status,
    startDate: sub.startDate ? new Date(sub.startDate).toISOString() : new Date().toISOString(),
    renewalDate: sub.renewalDate ? new Date(sub.renewalDate).toISOString() : new Date().toISOString(),
    price: Number(sub.price),
    notes: sub.notes ?? null,
    createdAt: sub.createdAt ? new Date(sub.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: sub.updatedAt ? new Date(sub.updatedAt).toISOString() : new Date().toISOString(),
    ...invoiceView(sub),
  };
}

/** Start of today in India, as an instant. */
function istStartOf(day: string) {
  return new Date(`${day}T00:00:00+05:30`);
}

async function getBillingKPIs() {
  const today = istDay(new Date());
  const monthStart = istStartOf(`${today.slice(0, 7)}-01`);
  const db = adminDB as any;
  const [unpaid, overdueInvoices, collected] = await Promise.all([
    db.gymSubscription.aggregate({
      where: { paymentStatus: { in: ['PENDING', 'PARTIAL'] }, status: { not: 'CANCELLED' } },
      _sum: { price: true, amountPaid: true },
    }),
    db.gymSubscription.count({
      where: { paymentStatus: { in: ['PENDING', 'PARTIAL'] }, status: { not: 'CANCELLED' }, dueDate: { lt: istStartOf(today) } },
    }),
    db.subscriptionPayment.aggregate({ where: { status: 'CAPTURED', paidAt: { gte: monthStart } }, _sum: { amount: true } }),
  ]);
  return {
    outstanding: Math.max(0, Number(unpaid._sum.price ?? 0) - Number(unpaid._sum.amountPaid ?? 0)),
    overdueInvoices,
    collectedThisMonth: Number(collected._sum.amount ?? 0),
  };
}

/** Ids of live periods ending within `days` that have NO later period queued (i.e. a renewal is actually due). */
async function dueForRenewalIds(days = 30): Promise<string[]> {
  const now = new Date();
  const until = new Date(now.getTime() + days * 86_400_000);
  const ending = await adminDB.gymSubscription.findMany({
    where: { status: { in: [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL] }, renewalDate: { gte: now, lte: until }, gymId: { notIn: await demoGymIds() } },
    select: { id: true, gymId: true, renewalDate: true },
  });
  if (!ending.length) return [];
  const later = await adminDB.gymSubscription.groupBy({
    by: ['gymId'],
    where: { gymId: { in: ending.map((e) => e.gymId) }, status: { in: [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL, GymSubscriptionStatus.PAST_DUE] } },
    _max: { renewalDate: true },
  });
  const maxEnd = new Map(later.map((g: any) => [g.gymId, g._max.renewalDate ? new Date(g._max.renewalDate).getTime() : 0]));
  return ending.filter((e) => (maxEnd.get(e.gymId) ?? 0) <= e.renewalDate.getTime()).map((e) => e.id);
}

async function getSubscriptionKPIs(): Promise<SubscriptionKPIsDTO> {
  const gymId = { notIn: await demoGymIds() };

  const [activeSubs, trialSubs, cancelledSubs, pastDueSubs, expiredSubs, expiringSubs] = await Promise.all([
    adminDB.gymSubscription.count({ where: { status: GymSubscriptionStatus.ACTIVE, gymId } }),
    adminDB.gymSubscription.count({ where: { status: GymSubscriptionStatus.TRIAL, gymId } }),
    adminDB.gymSubscription.count({ where: { status: GymSubscriptionStatus.CANCELLED, gymId } }),
    adminDB.gymSubscription.count({ where: { status: GymSubscriptionStatus.PAST_DUE, gymId } }),
    adminDB.gymSubscription.count({ where: { status: GymSubscriptionStatus.EXPIRED, gymId } }),
    dueForRenewalIds(30).then((ids) => ids.length),
  ]);

  return {
    activeSubs,
    trialSubs,
    expiringSubs,
    cancelledSubs,
    suspendedOrPastDue: pastDueSubs + expiredSubs,
    ...(await getBillingKPIs()),
  };
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET':
      return handleGetAll(req, res);
    case 'POST':
      return handleAssignPlan(req, res);
    default:
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      });
  }
}

async function handleGetAll(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { search, planId, status } = req.query;
    // partners' demo gyms aren't customers
    const where: any = { gymId: { notIn: await demoGymIds() } };

    if (status && status !== 'All') {
      const upperStatus = String(status).toUpperCase();
      if (upperStatus === 'EXPIRING') {
        where.id = { in: await dueForRenewalIds(30) };
      } else if (Object.values(GymSubscriptionStatus).includes(upperStatus as GymSubscriptionStatus)) {
        where.status = upperStatus as GymSubscriptionStatus;
      }
    }

    if (planId && typeof planId === 'string') {
      where.planId = planId;
    }

    // Payment filter: UNPAID | OVERDUE | PAID | WAIVED
    const payment = String(req.query.payment || '').toUpperCase();
    if (payment === 'UNPAID') {
      where.paymentStatus = { in: ['PENDING', 'PARTIAL'] };
      where.status = where.status ?? { not: GymSubscriptionStatus.CANCELLED };
    } else if (payment === 'OVERDUE') {
      where.paymentStatus = { in: ['PENDING', 'PARTIAL'] };
      where.status = where.status ?? { not: GymSubscriptionStatus.CANCELLED };
      where.dueDate = { lt: istStartOf(istDay(new Date())) };
    } else if (payment === 'PAID' || payment === 'WAIVED') {
      where.paymentStatus = payment;
    }

    if (search && typeof search === 'string') {
      const q = search.trim();
      where.OR = [
        { gym: { name: { contains: q, mode: 'insensitive' } } },
        { gym: { code: { contains: q, mode: 'insensitive' } } },
        { gym: { ownerName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    // Paginate only when the caller asks for it; existing screens load the full list.
    const wantsPaging = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
    const skip = (page - 1) * limit;

    const [records, total, kpis, cfg] = await Promise.all([
      adminDB.gymSubscription.findMany({
        where,
        include: { gym: true, plan: true },
        orderBy: { createdAt: 'desc' },
        ...(wantsPaging ? { skip, take: limit } : {}),
      }),
      adminDB.gymSubscription.count({ where }),
      getSubscriptionKPIs(),
      getBillingConfig(),
    ]);

    // Latest live end date per gym, to know whether a period already has a renewal queued
    const gymIds = Array.from(new Set(records.map((r) => r.gymId)));
    const liveEnds = gymIds.length
      ? await adminDB.gymSubscription.groupBy({
          by: ['gymId'],
          where: { gymId: { in: gymIds }, status: { in: [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL, GymSubscriptionStatus.PAST_DUE] } },
          _max: { renewalDate: true },
        })
      : [];
    const latestEnd = new Map(liveEnds.map((g: any) => [g.gymId, g._max.renewalDate ? new Date(g._max.renewalDate).getTime() : 0]));
    // Each gym's newest non-cancelled period — the only one Renew / Upgrade / Extend act on
    const newest = gymIds.length
      ? await adminDB.gymSubscription.groupBy({
          by: ['gymId'],
          where: { gymId: { in: gymIds }, status: { not: GymSubscriptionStatus.CANCELLED } },
          _max: { renewalDate: true },
        })
      : [];
    const newestEnd = new Map(newest.map((g: any) => [g.gymId, g._max.renewalDate ? new Date(g._max.renewalDate).getTime() : 0]));
    const today = istDay(new Date());

    return res.status(200).json({
      status: true,
      message: SUBSCRIPTION.SUCCESS.LISTED,
      data: {
        subscriptions: records.map((r: any) => ({
          ...formatSubscription(r),
          isLatest: r.status !== GymSubscriptionStatus.CANCELLED && newestEnd.get(r.gymId) === new Date(r.renewalDate).getTime(),
          billingFlag: billingFlag(
            {
              price: Number(r.price),
              paymentStatus: r.paymentStatus ?? 'PAID',
              status: r.status,
              renewalDate: r.renewalDate,
              dueDate: r.dueDate,
              startDate: r.startDate,
              hasNextPeriod: (latestEnd.get(r.gymId) ?? 0) > new Date(r.renewalDate).getTime(),
            },
            today,
            cfg.dueSoonDays,
          ),
        })),
        kpis,
      },
      pagination: wantsPaging ? {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      } : undefined,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin getAll subscriptions error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to retrieve subscriptions',
    });
  }
}

/** Retired: mid-period plan changes are upgrades only — see ./upgrade.ts. Renew handles everything else. */
async function handleAssignPlan(_req: NextApiRequest, res: NextApiResponse) {
  return res.status(410).json({ status: false, message: 'Use POST /api/v1/superadmin/subscriptions/upgrade, or Renew for plan changes at renewal.' });
}

export default withSuperAdminAuth(handler);
