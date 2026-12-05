import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { HttpError, NotFoundError } from '@errors/index';
import { clearEntitlementsCache } from '@helpers/entitlements';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { PlanResponseDTO, PlanFeaturesPayload } from '@interface/plan';
import { sanitizeFeaturesPayload, normalizePlanFeatures } from '@constants/planFeatures';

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

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PUT') {
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }

  try {
    const { planKey, features, limits, analyticsLevel } = req.body || {};
    
    if (!planKey || typeof planKey !== 'string' || !features || typeof features !== 'object' || Array.isArray(features) || !limits || typeof limits !== 'object' || Array.isArray(limits)) {
      return res.status(400).json({
        status: false,
        message: 'Invalid payload: require planKey (string), features (object map), and limits (object)',
      });
    }

    const plan = await adminDB.plan.findUnique({
      where: { id: planKey },
    });

    if (!plan) {
      throw new NotFoundError(`Plan '${planKey}' not found`);
    }

    const sanitized = sanitizeFeaturesPayload(features, limits, analyticsLevel, normalizePlanFeatures(plan.features).analyticsLevel);

    const updatedPlan = await adminDB.plan.update({
      where: { id: plan.id },
      data: {
        features: sanitized as any,
      },
      include: {
        _count: {
          select: {
            subscriptions: {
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
        type: 'UPDATE',
        action: `Plan features updated: ${updatedPlan.name}`,
        entityType: 'Plan',
        entityId: updatedPlan.id,
        metadata: {
          enabledCount: Object.values(sanitized.enabledFeatures).filter(Boolean).length,
          analyticsLevel: sanitized.analyticsLevel,
          limits: sanitized.limits,
        },
      },
    });

    clearEntitlementsCache();
    const data = formatPlan(updatedPlan);

    return res.status(200).json({
      status: true,
      message: 'Plan features updated successfully',
      data,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin plan features update error: %o', error?.message || error);
    const statusCode =
      error?.code === 'P2025' ? 404 : error instanceof HttpError ? error.httpCode : error.statusCode || error.status || 500;

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to update plan features',
    });
  }
}

export default withSuperAdminAuth(handler);
