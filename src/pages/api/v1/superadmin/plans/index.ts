import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { PLAN } from '@responseMessages/superadmin';
import { HttpError, ConflictError, NotFoundError } from '@errors/index';
import { clearEntitlementsCache } from '@helpers/entitlements';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { PlanResponseDTO, PlanFeaturesPayload } from '@interface/plan';
import { sanitizeFeaturesPayload, parsePrice, parseBool, normalizePlanFeatures } from '@constants/planFeatures';

function formatPlan(plan: any): PlanResponseDTO {
  const parsedFeatures = normalizePlanFeatures(plan.features);

  return {
    id: plan.id,
    name: plan.name,
    description: plan.description ?? null,
    monthlyPrice: Number(plan.monthlyPrice),
    yearlyPrice: Number(plan.yearlyPrice),
    features: parsedFeatures,
    isActive: Boolean(plan.isActive),
    sortOrder: plan.sortOrder ?? 0,
    activeGymsCount: plan._count?.subscriptions ?? 0,
    createdAt: new Date(plan.createdAt).toISOString(),
    updatedAt: new Date(plan.updatedAt).toISOString(),
  };
}


/** Unique-name race (two creates at once) → 409 instead of 500. */
function mapPlanConflict(error: any) {
  if (error?.code === 'P2002') return new ConflictError(PLAN.ERROR.NAME_EXISTS);
  if (error?.code === 'P2025') return new NotFoundError(PLAN.ERROR.NOT_FOUND);
  return error;
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET':
      return handleGetAll(req, res);
    case 'POST':
      return handleCreate(req, res);
    default:
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      });
  }
}

async function handleGetAll(_req: NextApiRequest, res: NextApiResponse) {
  try {
    const plans = await adminDB.plan.findMany({
      include: {
        _count: {
          select: {
            subscriptions: {
              // Gyms on this plan right now: running (incl. grace), not queued renewals
              where: {
                status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] },
                startDate: { lte: new Date() },
              },
            },
          },
        },
      },
      orderBy: [
        { sortOrder: 'asc' },
        { monthlyPrice: 'asc' }
      ],
    });

    const data = plans.map(p => formatPlan(p));
    return res.status(200).json({
      status: true,
      message: PLAN.SUCCESS.LISTED,
      data,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin getAll plans error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to fetch plans',
    });
  }
}

async function handleCreate(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { name, description, monthlyPrice, yearlyPrice, features, isActive } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        status: false,
        message: 'Plan name is required',
      });
    }

    if (name.trim().length > 60) {
      return res.status(400).json({ status: false, message: 'Plan name must be 60 characters or fewer' });
    }
    const monthly = parsePrice('Monthly price', monthlyPrice);
    const yearly = parsePrice('Yearly price', yearlyPrice);

    const trimmedName = name.trim();
    const existing = await adminDB.plan.findFirst({
      where: {
        name: {
          equals: trimmedName,
          mode: 'insensitive',
        },
      },
    });

    if (existing) {
      throw new ConflictError(PLAN.ERROR.NAME_EXISTS);
    }

    const rawFeatures = features || { enabledFeatures: {}, limits: {} };
    const featuresPayload = sanitizeFeaturesPayload(rawFeatures.enabledFeatures, rawFeatures.limits, rawFeatures.analyticsLevel);
    if (description !== undefined && description !== null && typeof description !== 'string') {
      return res.status(400).json({ status: false, message: 'Description must be text' });
    }

    const created = await adminDB.plan.create({
      data: {
        name: trimmedName,
        description: description ? String(description).trim().slice(0, 300) : null,
        monthlyPrice: monthly,
        yearlyPrice: yearly,
        features: featuresPayload as any,
        isActive: isActive === undefined ? true : parseBool('isActive', isActive),
      },
      include: {
        _count: {
          select: {
            subscriptions: {
              // Gyms on this plan right now: running (incl. grace), not queued renewals
              where: {
                status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] },
                startDate: { lte: new Date() },
              },
            },
          },
        },
      },
    });

    await adminDB.auditLog.create({
      data: {
        actorAdminId: (req as any).user?.id ?? null,
        type: 'CREATE',
        action: `Plan created: ${created.name}`,
        entityType: 'Plan',
        entityId: created.id,
        metadata: { monthlyPrice: Number(created.monthlyPrice), yearlyPrice: Number(created.yearlyPrice) }
      }
    });

    clearEntitlementsCache();
    const data = formatPlan(created);

    return res.status(201).json({
      status: true,
      message: PLAN.SUCCESS.CREATED,
      data,
    });
  } catch (rawError: any) {
    const error = mapPlanConflict(rawError);
    LoggerInstance.error('SuperAdmin create plan error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to create plan',
    });
  }
}

export default withSuperAdminAuth(handler);
