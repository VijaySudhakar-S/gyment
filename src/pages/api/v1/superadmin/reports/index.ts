import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { GymStatus, GymSubscriptionStatus, GymRole, UserStatus, BillingCycle } from '@adminDB/index';
import { REPORTS } from '@responseMessages/superadmin';
import { HttpError } from '@errors/index';
import { ExportType } from '@interface/report';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { demoGymIds } from '@/lib/demo/ids';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'POST':
      return handleExport(req, res);
    default:
      res.setHeader('Allow', ['POST']);
      return res.status(405).json({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      });
  }
}

async function handleExport(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { type = 'gyms' } = req.body || {};

    if (!['gyms', 'subscriptions', 'revenue', 'users'].includes(type)) {
      return res.status(400).json({
        status: false,
        message: 'Invalid export type. Allowed: gyms, subscriptions, revenue, users',
      });
    }

    let result: { filename: string; mimeType: string; content: string };

    switch (type as ExportType) {
      case 'gyms': {
        const gyms = await adminDB.gym.findMany({
          where: { id: { notIn: await demoGymIds() } },
          include: {
            subscriptions: {
              where: { status: { in: [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL] } },
              include: { plan: true },
              take: 1,
            },
          },
          orderBy: { createdAt: 'desc' },
        });

        const headers = ['Code', 'Name', 'Location', 'Owner Name', 'Contact Phone', 'Contact Email', 'Status', 'Plan', 'Created At'];
        const rows = gyms.map(g => [
          `"${g.code}"`,
          `"${g.name}"`,
          `"${g.location}"`,
          `"${g.ownerName || ''}"`,
          `"${g.contactPhone || ''}"`,
          `"${g.contactEmail || ''}"`,
          `"${g.status}"`,
          `"${g.subscriptions[0]?.plan?.name || ''}"`,
          `"${new Date(g.createdAt).toISOString()}"`,
        ]);

        const content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        result = {
          filename: `gyms_report_${Date.now()}.csv`,
          mimeType: 'text/csv',
          content,
        };
        break;
      }

      case 'subscriptions': {
        const subs = await adminDB.gymSubscription.findMany({
          where: { gymId: { notIn: await demoGymIds() } },
          include: { gym: true, plan: true },
          orderBy: { createdAt: 'desc' },
        });

        const headers = ['Gym Code', 'Gym Name', 'Plan', 'Billing Cycle', 'Price', 'Status', 'Start Date', 'Renewal Date'];
        const rows = subs.map(s => [
          `"${s.gym?.code || ''}"`,
          `"${s.gym?.name || ''}"`,
          `"${s.plan?.name || ''}"`,
          `"${s.billingCycle}"`,
          `"${s.price}"`,
          `"${s.status}"`,
          `"${new Date(s.startDate).toISOString()}"`,
          `"${new Date(s.renewalDate).toISOString()}"`,
        ]);

        const content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        result = {
          filename: `subscriptions_report_${Date.now()}.csv`,
          mimeType: 'text/csv',
          content,
        };
        break;
      }

      case 'users': {
        const users = await adminDB.user.findMany({
          include: {
            gymMemberships: {
              include: { gym: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        });

        const headers = ['Name', 'Email', 'Phone', 'Status', 'Gym Memberships', 'Created At'];
        const rows = users.map(u => [
          `"${u.name}"`,
          `"${u.email}"`,
          `"${u.phone || ''}"`,
          `"${u.status}"`,
          `"${u.gymMemberships.map(m => `${m.gym.name} (${m.role})`).join('; ')}"`,
          `"${new Date(u.createdAt).toISOString()}"`,
        ]);

        const content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        result = {
          filename: `users_report_${Date.now()}.csv`,
          mimeType: 'text/csv',
          content,
        };
        break;
      }

      case 'revenue': {
        const subs = await adminDB.gymSubscription.findMany({
          where: { status: GymSubscriptionStatus.ACTIVE, gymId: { notIn: await demoGymIds() } },
          include: { gym: true, plan: true },
          orderBy: { createdAt: 'desc' },
        });

        const headers = ['Gym Name', 'Plan', 'Billing Cycle', 'Annual Price Equivalent', 'Renewal Date'];
        const rows = subs.map(s => {
          const price = Number(s.price);
          const annual = s.billingCycle === BillingCycle.YEARLY ? price : price * 12;
          return [
            `"${s.gym?.name || ''}"`,
            `"${s.plan?.name || ''}"`,
            `"${s.billingCycle}"`,
            `"${annual}"`,
            `"${new Date(s.renewalDate).toISOString()}"`,
          ];
        });

        const content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        result = {
          filename: `revenue_report_${Date.now()}.csv`,
          mimeType: 'text/csv',
          content,
        };
        break;
      }
    }

    return res.status(200).json({
      status: true,
      message: REPORTS.SUCCESS.EXPORTED,
      data: result,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin export reports error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || REPORTS.ERROR.EXPORT_FAILED,
    });
  }
}

export default withSuperAdminAuth(handler);
