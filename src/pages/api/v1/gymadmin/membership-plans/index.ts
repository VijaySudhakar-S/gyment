import { withPermission } from '@/lib/gymadmin/permissions';
import type { Prisma } from '@tenantDB/index';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';
import { createPlan, listPlans, planOptions } from '@/lib/gymadmin/plans/service';
import { ok, parsePaging, pick, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    const db = req.db!;

    if (req.method === 'GET') {
      // New screens: options for pickers, or a paged list for the plans page
      if (req.query.view === 'options') return ok(res, await planOptions(db));
      if (req.query.page !== undefined) {
        const p = parsePaging(req.query, 12);
        return ok(res, await listPlans(db, { ...p, status: pick(req.query.status, ['all', 'active', 'disabled'] as const, 'all') }));
      }
      // Legacy array (members detail / payments screens)
      const { status } = req.query;
      const whereClause: Prisma.MembershipPlanWhereInput = {};
      if (status === 'Active') {
        whereClause.isActive = true;
      } else if (status === 'Disabled') {
        whereClause.isActive = false;
      }

      const plans = await db.membershipPlan.findMany({
        where: whereClause,
        orderBy: { createdAt: 'asc' },
        include: {
          _count: {
            select: {
              subscriptions: {
                where: { status: 'ACTIVE' },
              },
            },
          },
        },
      });

      const formatted = plans.map((p) => {
        let durationText = `${p.durationMonths} Month${p.durationMonths > 1 ? 's' : ''}`;
        if (p.durationMonths === 1) durationText = 'Monthly';
        else if (p.durationMonths === 3) durationText = 'Quarterly';
        else if (p.durationMonths === 12) durationText = 'Yearly';

        return {
          id: p.id,
          name: p.name,
          price: Number(p.price),
          duration: durationText,
          durationDays: p.durationMonths * 30,
          desc: p.description || '',
          status: p.isActive ? ('Active' as const) : ('Disabled' as const),
          features: Array.isArray(p.features) ? (p.features as string[]) : [],
          activeMembers: p._count?.subscriptions ?? 0,
          durationMonths: p.durationMonths,
          admissionFee: Number(p.admissionFee ?? 0),
        };
      });

      return res.status(200).json({
        status: true,
        message: 'Membership plans retrieved successfully',
        data: formatted,
      });
    }

    if (req.method === 'POST') {
      try {
        const plan = await createPlan(db, req.body || {});
        return res.status(201).json({ status: true, message: `“${plan.name}” was created.`, data: plan });
      } catch (e) {
        return sendTeamError(res, e, 'Could not create the plan.');
      }
    }

    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (error) {
    LoggerInstance.error('Membership Plans Error: %o', (error as Error)?.message || error);
    return res.status(500).json({
      status: false,
      message: (error as Error).message || 'Internal server error',
    });
  }
}

export default withGymAuth(withPermission((r) => (r.method === 'GET' ? 'plans.view' : 'plans.edit'), withPlan({ feature: 'membership_management' }, handler)));
