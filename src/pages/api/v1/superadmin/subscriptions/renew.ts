import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { SUBSCRIPTION } from '@responseMessages/superadmin';
import { HttpError, NotFoundError, BadRequestError } from '@errors/index';
import { BillingCycle, GymSubscriptionStatus, ActivityType } from '@adminDB/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { GymSubscriptionResponseDTO } from '@interface/subscription';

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
  };
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({
      status: false,
      message: `Method ${req.method} Not Allowed`,
    });
  }

  try {
    const { gymId, planId, billingCycle, startDate: customStart, renewalDate: customRenewal, price, notes } = req.body || {};

    if (!gymId || typeof gymId !== 'string') {
      return res.status(400).json({ status: false, message: 'Gym ID is required' });
    }

    const gym = await adminDB.gym.findUnique({
      where: { id: gymId },
      include: {
        subscriptions: {
          orderBy: { renewalDate: 'desc' },
          take: 1,
          include: { plan: true },
        },
      },
    });

    if (!gym) {
      throw new NotFoundError(SUBSCRIPTION.ERROR.GYM_NOT_FOUND);
    }

    let plan;
    if (planId) {
      plan = await adminDB.plan.findUnique({ where: { id: planId } });
    } else if (gym.subscriptions[0]?.plan) {
      plan = gym.subscriptions[0].plan;
    } else {
      plan = await adminDB.plan.findFirst({ orderBy: { createdAt: 'asc' } });
    }

    if (!plan) {
      throw new BadRequestError('No plan found for renewal');
    }

    const cycle: BillingCycle = billingCycle === 'YEARLY' ? BillingCycle.YEARLY : BillingCycle.MONTHLY;

    const now = new Date();
    const latestSub = gym.subscriptions[0];

    // Determine start date
    let startDate: Date;
    if (customStart) {
      startDate = new Date(customStart);
    } else {
      startDate = latestSub && new Date(latestSub.renewalDate) > now ? new Date(latestSub.renewalDate) : now;
    }

    // Determine renewal date
    let renewalDate: Date;
    if (customRenewal) {
      renewalDate = new Date(customRenewal);
    } else {
      renewalDate = new Date(startDate);
      if (cycle === BillingCycle.YEARLY) {
        renewalDate.setFullYear(renewalDate.getFullYear() + 1);
      } else {
        renewalDate.setMonth(renewalDate.getMonth() + 1);
      }
    }

    const finalPrice = price !== undefined && price !== null && price !== ''
      ? Number(price)
      : (cycle === BillingCycle.YEARLY ? Number(plan.yearlyPrice) : Number(plan.monthlyPrice));

    const methodNote = req.body?.paymentMethod ? `via ${req.body.paymentMethod}` : '';
    const fullNotes = [notes ? String(notes).trim() : null, methodNote ? `Paid ${methodNote}` : null]
      .filter(Boolean)
      .join(' | ') || `Manual renewal: ${plan.name} (${cycle})`;

    const newSub = await adminDB.$transaction(async (tx) => {
      // Create new active subscription record
      const created = await tx.gymSubscription.create({
        data: {
          gymId,
          planId: plan.id,
          billingCycle: cycle,
          price: finalPrice,
          status: GymSubscriptionStatus.ACTIVE,
          startDate,
          renewalDate,
          notes: fullNotes,
        },
        include: { gym: true, plan: true },
      });

      // If gym was suspended or inactive, activate it
      if (gym.status === 'SUSPENDED' || gym.status === 'INACTIVE') {
        await tx.gym.update({
          where: { id: gym.id },
          data: { status: 'ACTIVE' },
        });
      }

      await tx.auditLog.create({
        data: {
          type: ActivityType.SUBSCRIPTION,
          action: `Renewed gym subscription: ${plan.name}`,
          details: `Gym ${gym.name} renewed to ${plan.name} (${cycle}) until ${renewalDate.toLocaleDateString()} for ₹${finalPrice}`,
          entityType: 'GymSubscription',
          entityId: created.id,
          gymId: gym.id,
        },
      });

      return formatSubscription(created);
    });

    return res.status(200).json({
      status: true,
      message: 'Gym subscription renewed successfully',
      data: newSub,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin renew subscription error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to renew subscription',
    });
  }
}

export default withSuperAdminAuth(handler);
