import type { NextApiRequest, NextApiResponse } from 'next';
import { clearEntitlementsCache } from '@helpers/entitlements';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { GYM_TENANT } from '@responseMessages/superadmin';
import { HttpError, NotFoundError, BadRequestError } from '@errors/index';
import { GymRole, GymStatus } from '@adminDB/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { GymResponseDTO } from '@interface/gym';
import { GymInputError, validateUpdateGym } from '@/lib/gyms/validate';
import { DEMO_GYM_LOCKED, isDemoGym } from '@/lib/demo/ids';

function formatGym(gym: any): GymResponseDTO {
  // Current period: live and started, else the latest non-cancelled one
  const subs: any[] = gym.subscriptions || [];
  const live = subs.filter((x) => ['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(x.status));
  const activeSub =
    live.find((x) => new Date(x.startDate).getTime() <= Date.now()) ?? live[0] ?? subs.find((x) => x.status !== 'CANCELLED') ?? null;
  const primaryGymUser = gym.users && gym.users.length > 0 ? gym.users.find((u: any) => u.isPrimary) || gym.users[0] : null;
  const primaryAdminUser = primaryGymUser?.user || null;

  return {
    id: gym.id,
    code: gym.code,
    schemaName: gym.schemaName,
    selfSignup: (gym.meta as { source?: string } | null)?.source === 'self_signup',
    name: gym.name,
    location: gym.location,
    address: gym.address ?? null,
    city: gym.city ?? null,
    state: gym.state ?? null,
    country: gym.country ?? 'India',
    pincode: gym.pincode ?? null,
    contactEmail: gym.contactEmail ?? primaryAdminUser?.email ?? null,
    contactPhone: gym.contactPhone ?? primaryAdminUser?.phone ?? null,
    ownerName: gym.ownerName ?? primaryAdminUser?.name ?? null,
    ownerPhone: gym.ownerPhone ?? primaryAdminUser?.phone ?? null,
    status: gym.status,
    activeSubscription: activeSub
      ? {
          id: activeSub.id,
          planId: activeSub.planId,
          planName: activeSub.plan?.name || '',
          billingCycle: activeSub.billingCycle,
          status: activeSub.status,
          price: Number(activeSub.price),
          listPrice: Number(activeSub.billingCycle === 'YEARLY' ? activeSub.plan?.yearlyPrice ?? activeSub.price : activeSub.plan?.monthlyPrice ?? activeSub.price),
          startDate: activeSub.startDate,
          renewalDate: activeSub.renewalDate,
        }
      : null,
    primaryAdmin: primaryAdminUser
      ? {
          id: primaryAdminUser.id,
          name: primaryAdminUser.name,
          email: primaryAdminUser.email,
          phone: primaryAdminUser.phone ?? null,
        }
      : null,
    createdAt: gym.createdAt,
    updatedAt: gym.updatedAt,
  };
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({
      status: false,
      message: 'Gym ID is required in URL parameter',
    });
  }

  // a partner's demo gym is managed from Partners → Demo gyms
  if (req.method !== 'GET' && typeof id === 'string' && (await isDemoGym(id))) return res.status(409).json({ status: false, message: DEMO_GYM_LOCKED });

  switch (req.method) {
    case 'GET':
      return handleGetById(id, res);
    case 'PUT':
      return handleUpdate(id, req, res);
    case 'PATCH':
      return handleToggleStatus(id, req, res);
    case 'DELETE':
      return handleDelete(id, req, res);
    default:
      res.setHeader('Allow', ['GET', 'PUT', 'PATCH', 'DELETE']);
      return res.status(405).json({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      });
  }
}

async function handleGetById(id: string, res: NextApiResponse) {
  try {
    const gym = await adminDB.gym.findUnique({
      where: { id },
      include: {
        subscriptions: {
          where: { status: { not: 'CANCELLED' } },
          include: { plan: true },
          orderBy: { startDate: 'desc' },
          take: 3,
        },
        users: {
          where: { role: GymRole.GYM_ADMIN },
          include: { user: true },
        },
      },
    });

    if (!gym) {
      throw new NotFoundError(GYM_TENANT.ERROR.NOT_FOUND);
    }

    const data = formatGym(gym);
    clearEntitlementsCache();

    return res.status(200).json({
      status: true,
      message: GYM_TENANT.SUCCESS.FETCHED,
      data,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin get gym by ID error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to fetch gym',
    });
  }
}

async function handleUpdate(id: string, req: NextApiRequest, res: NextApiResponse) {
  try {
    const updateData = validateUpdateGym(req.body || {});

    const existing = await adminDB.gym.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError(GYM_TENANT.ERROR.NOT_FOUND);
    }
    if (Object.keys(updateData).length === 0) {
      throw new BadRequestError('Nothing to update.');
    }

    const updatedGym = await adminDB.gym.update({
      where: { id },
      data: updateData,
    });

    await adminDB.auditLog.create({
      data: {
        type: 'UPDATE',
        action: `Gym updated: ${updatedGym.name}`,
        details: `Changed: ${Object.keys(updateData).join(', ')}`,
        entityType: 'Gym',
        entityId: updatedGym.id,
        gymId: updatedGym.id,
        actorAdminId: (req as any).user?.id ?? null,
        metadata: { status: updatedGym.status, city: updatedGym.city }
      }
    });

    const fullGym = await adminDB.gym.findUnique({
      where: { id },
      include: {
        subscriptions: {
          where: { status: { not: 'CANCELLED' } },
          include: { plan: true },
          orderBy: { startDate: 'desc' },
          take: 3,
        },
        users: {
          where: { role: GymRole.GYM_ADMIN },
          include: { user: true },
        },
      },
    });

    const data = formatGym(fullGym);

    clearEntitlementsCache();

    return res.status(200).json({
      status: true,
      message: GYM_TENANT.SUCCESS.UPDATED,
      data,
    });
  } catch (error: any) {
    if (error instanceof GymInputError) {
      return res.status(400).json({ status: false, message: error.message, field: error.field ?? null });
    }
    LoggerInstance.error('SuperAdmin update gym error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to update gym',
    });
  }
}

async function handleToggleStatus(id: string, req: NextApiRequest, res: NextApiResponse) {
  try {
    const { status } = req.body || {};

    const existing = await adminDB.gym.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError(GYM_TENANT.ERROR.NOT_FOUND);
    }

    const allowed = [GymStatus.ACTIVE, GymStatus.SUSPENDED, GymStatus.INACTIVE, GymStatus.TRIAL];
    if (status !== undefined && !allowed.includes(status)) {
      throw new BadRequestError('Status must be ACTIVE, TRIAL, SUSPENDED or INACTIVE.');
    }
    const newStatus = status !== undefined ? status : (existing.status === GymStatus.ACTIVE ? GymStatus.SUSPENDED : GymStatus.ACTIVE);

    // Re-activating a gym with nothing to bill against would still lock its owner out at login
    if (newStatus === GymStatus.ACTIVE || newStatus === GymStatus.TRIAL) {
      const live = await adminDB.gymSubscription.findFirst({
        where: { gymId: id, status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] } },
        select: { id: true },
      });
      if (!live) {
        throw new BadRequestError('This gym has no active subscription. Renew it instead — renewing also re-activates the gym.');
      }
    }

    const updated = await adminDB.gym.update({
      where: { id },
      data: { status: newStatus },
    });

    await adminDB.auditLog.create({
      data: {
        type: 'STATUS',
        action: `Gym status changed to ${updated.status}: ${updated.name}`,
        gymId: updated.id,
        actorAdminId: (req as any).user?.id ?? null,
        entityType: 'Gym',
        entityId: updated.id,
        metadata: { status: updated.status }
      }
    });

    const fullGym = await adminDB.gym.findUnique({
      where: { id },
      include: {
        subscriptions: {
          where: { status: { not: 'CANCELLED' } },
          include: { plan: true },
          orderBy: { startDate: 'desc' },
          take: 3,
        },
        users: {
          where: { role: GymRole.GYM_ADMIN },
          include: { user: true },
        },
      },
    });

    const data = formatGym(fullGym);

    clearEntitlementsCache();

    return res.status(200).json({
      status: true,
      message: GYM_TENANT.SUCCESS.UPDATED,
      data,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin toggle gym status error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to toggle gym status',
    });
  }
}

async function handleDelete(id: string, req: NextApiRequest, res: NextApiResponse) {
  try {
    const existing = await adminDB.gym.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError(GYM_TENANT.ERROR.NOT_FOUND);
    }

    // Never erase money history: a gym that has paid us can be suspended, not deleted
    const paid = await (adminDB as any).subscriptionPayment.count({ where: { gymId: id, status: 'CAPTURED' } });
    if (paid > 0) {
      throw new BadRequestError(`${existing.name} has ${paid} recorded payment${paid === 1 ? '' : 's'}, so it can’t be deleted. Suspend it instead.`);
    }

    const memberIds = (await adminDB.gymUser.findMany({ where: { gymId: id }, select: { userId: true } })).map((m) => m.userId);

    await adminDB.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${existing.schemaName}" CASCADE;`);
    await adminDB.gym.delete({ where: { id } });

    // Staff accounts that belonged only to this gym would be orphaned logins — remove them
    let removedUsers = 0;
    if (memberIds.length) {
      try {
        const r = await adminDB.user.deleteMany({ where: { id: { in: memberIds }, gymMemberships: { none: {} } } });
        removedUsers = r.count;
      } catch (e: any) {
        LoggerInstance.warn('Could not remove orphaned gym users: %o', e?.message || e); // gym is already deleted; not fatal
      }
    }

    await adminDB.auditLog.create({
      data: {
        type: 'DELETE',
        action: `Gym Deleted (Schema dropped): ${existing.name}`,
        actorAdminId: (req as any).user?.id ?? null,
        entityType: 'Gym',
        entityId: existing.id,
        metadata: { schema: existing.schemaName, removedUsers }
      }
    });

    clearEntitlementsCache();

    return res.status(200).json({
      status: true,
      message: GYM_TENANT.SUCCESS.DELETED,
      data: { id },
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin delete gym error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to delete gym',
    });
  }
}

export default withSuperAdminAuth(handler);
