import type { NextApiRequest, NextApiResponse } from 'next';
import { clearEntitlementsCache } from '@helpers/entitlements';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { SUBSCRIPTION } from '@responseMessages/superadmin';
import { HttpError, NotFoundError, BadRequestError } from '@errors/index';
import { GymSubscriptionStatus, ActivityType } from '@adminDB/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { GymSubscriptionResponseDTO } from '@interface/subscription';
import { invoiceView, extendPeriod, cancelPeriod } from '@/lib/billing/service';
import { sendBillingError, actorId } from '@/lib/billing/http';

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

/**
 * GET    — one billing period
 * PATCH  — { action: 'EXTEND', days, reason } | { action: 'CANCEL', reason }
 * DELETE — remove a record entered by mistake (only when it has no payment history)
 *
 * Periods are never edited in place: renew, upgrade, extend, waive and void cover every change
 * and each leaves an audit trail.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!id) return res.status(400).json({ status: false, message: 'Subscription id is required' });

  switch (req.method) {
    case 'GET':
      return handleGetById(id, res);
    case 'PATCH':
      return handleAction(id, req, res);
    case 'DELETE':
      return handleDeleteRecord(id, req, res);
    default:
      res.setHeader('Allow', ['GET', 'PATCH', 'DELETE']);
      return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  }
}

async function handleGetById(id: string, res: NextApiResponse) {
  try {
    const record = await adminDB.gymSubscription.findUnique({ where: { id }, include: { gym: true, plan: true } });
    if (!record) throw new NotFoundError(SUBSCRIPTION.ERROR.NOT_FOUND);
    return res.status(200).json({ status: true, message: SUBSCRIPTION.SUCCESS.FETCHED, data: formatSubscription(record) });
  } catch (error: any) {
    const statusCode = error instanceof HttpError ? error.httpCode : 500;
    if (statusCode === 500) LoggerInstance.error('SuperAdmin get subscription error: %o', error?.message || error);
    return res.status(statusCode).json({ status: false, message: error.message || SUBSCRIPTION.ERROR.NOT_FOUND });
  }
}

async function handleAction(id: string, req: NextApiRequest, res: NextApiResponse) {
  const { action, days, reason } = req.body || {};
  try {
    if (action === 'EXTEND') {
      const data = await extendPeriod({ subscriptionId: id, days, reason, actorAdminId: actorId(req) });
      return res.status(200).json({ status: true, message: `Extended by ${Number(days)} days`, data });
    }
    if (action === 'CANCEL') {
      const data = await cancelPeriod({ subscriptionId: id, reason, actorAdminId: actorId(req) });
      return res.status(200).json({ status: true, message: data.suspended ? 'Cancelled — gym suspended' : 'Cancelled', data });
    }
    return res.status(400).json({ status: false, message: 'action must be EXTEND or CANCEL' });
  } catch (error) {
    return sendBillingError(res, error, 'Failed to update subscription');
  }
}

async function handleDeleteRecord(id: string, req: NextApiRequest, res: NextApiResponse) {
  try {
    const existing = await adminDB.gymSubscription.findUnique({ where: { id }, include: { gym: true, plan: true } });
    if (!existing) throw new NotFoundError(SUBSCRIPTION.ERROR.NOT_FOUND);

    // The money trail must never disappear
    const paymentCount = await (adminDB as any).subscriptionPayment.count({ where: { subscriptionId: id } });
    if (paymentCount > 0) {
      throw new BadRequestError('This record has payment history, so it can’t be deleted — cancel it instead.');
    }

    if (existing.startDate <= new Date()) {
      const queuedAfter = await adminDB.gymSubscription.findFirst({
        where: { gymId: existing.gymId, id: { not: id }, status: { in: [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL] }, startDate: { gt: new Date() } },
        select: { id: true },
      });
      if (queuedAfter) throw new BadRequestError('A renewal is queued after this period. Delete or cancel that one first.');
    }

    let suspended = false;
    await adminDB.$transaction(async (tx) => {
      await tx.gymSubscription.delete({ where: { id } });
      // Nothing running today any more → the gym can't operate
      const running = await tx.gymSubscription.findFirst({
        where: { gymId: existing.gymId, status: { in: [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL, GymSubscriptionStatus.PAST_DUE] }, startDate: { lte: new Date() } },
        select: { id: true },
      });
      if (!running && existing.gym.status !== 'SUSPENDED') {
        await tx.gym.update({ where: { id: existing.gymId }, data: { status: 'SUSPENDED' } });
        suspended = true;
      }
      await tx.auditLog.create({
        data: {
          type: ActivityType.SUBSCRIPTION,
          action: 'Billing record deleted',
          details: `${existing.gym.name}: ${existing.plan.name} ${existing.startDate.toISOString().slice(0, 10)} → ${existing.renewalDate.toISOString().slice(0, 10)}${(existing as any).invoiceNo ? ` (${(existing as any).invoiceNo})` : ''}${suspended ? ' · gym suspended' : ''}`,
          entityType: 'GymSubscription',
          entityId: id,
          gymId: existing.gymId,
          actorAdminId: actorId(req),
        },
      });
    });

    clearEntitlementsCache();
    return res.status(200).json({ status: true, message: suspended ? 'Record deleted — gym suspended (nothing running)' : 'Record deleted', data: { id, suspended } });
  } catch (error: any) {
    const statusCode = error instanceof HttpError ? error.httpCode : 500;
    if (statusCode === 500) LoggerInstance.error('SuperAdmin delete subscription error: %o', error?.message || error);
    return res.status(statusCode).json({ status: false, message: error.message || 'Failed to delete record' });
  }
}

export default withSuperAdminAuth(handler);

