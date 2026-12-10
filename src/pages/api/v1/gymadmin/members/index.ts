import { requireDiscountAllowed, withPermission } from '@/lib/gymadmin/permissions';
import type { Prisma } from '@tenantDB/index';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';
import { createMember } from '@/lib/gymadmin/members/service';
import { sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    const db = req.db!;

    if (req.method === 'GET') {
      const { search, status, trainer, plan, limit } = req.query;

      const whereClause: Prisma.MemberWhereInput = {};

      if (search && typeof search === 'string') {
        const query = search.trim();
        whereClause.OR = [
          { firstName: { contains: query, mode: 'insensitive' } },
          { lastName: { contains: query, mode: 'insensitive' } },
          { phone: { contains: query } },
          { memberCode: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
        ];
      }

      if (status && typeof status === 'string' && status !== 'All') {
        const statusUpper = status.toUpperCase();
        if (['ACTIVE', 'INACTIVE', 'FROZEN', 'EXPIRED'].includes(statusUpper)) {
          whereClause.status = statusUpper as Prisma.MemberWhereInput['status'];
        }
      }

      const takeLimit = limit ? Math.min(100, Math.max(1, parseInt(String(limit), 10))) : undefined;

      const members = await db.member.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        ...(takeLimit ? { take: takeLimit } : {}),
        include: {
          assignedTrainer: true,
          subscriptions: {
            orderBy: { endDate: 'desc' },
            include: {
              plan: true,
            },
          },
          payments: {
            take: 1,
            orderBy: { paymentDate: 'desc' },
          },
          _count: {
            select: { attendances: true },
          },
        },
      });

      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const filteredMembers = members
        .map((m) => {
          const fullName = `${m.firstName} ${m.lastName}`.trim();
          const activeSub = m.subscriptions[0];
          const latestPayment = m.payments[0];

          const planName = activeSub?.plan?.name || 'No Plan';
          const startDate = activeSub?.startDate
            ? activeSub.startDate.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : m.joinedDate.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });

          const expiryDate = activeSub?.endDate
            ? activeSub.endDate.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : '—';

          const daysRemaining = activeSub?.endDate
            ? Math.ceil((activeSub.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
            : null;

          let displayStatus: 'Active' | 'Expiring Soon' | 'Expired' | 'Inactive' = 'Active';
          if (m.status === 'INACTIVE' || m.status === 'FROZEN') {
            displayStatus = 'Inactive';
          } else if (daysRemaining !== null) {
            if (daysRemaining < 0) {
              displayStatus = 'Expired';
            } else if (daysRemaining <= 7) {
              displayStatus = 'Expiring Soon';
            } else {
              displayStatus = 'Active';
            }
          } else {
            displayStatus = m.status === 'ACTIVE' ? 'Active' : 'Inactive';
          }

          let paymentStatus: 'Paid' | 'Pending' | 'Overdue' = 'Paid';
          if (activeSub && activeSub.balanceAmount && Number(activeSub.balanceAmount) > 0) {
            paymentStatus = 'Pending';
          } else if (daysRemaining !== null && daysRemaining < 0) {
            paymentStatus = 'Overdue';
          }

          return {
            id: m.id,
            name: fullName,
            phone: m.phone,
            email: m.email || '',
            plan: planName,
            planId: activeSub?.planId,
            start: startDate,
            expiry: expiryDate,
            status: displayStatus,
            daysRemaining: daysRemaining ?? 0,
            payment: paymentStatus,
            memberCode: m.memberCode,
            paidAmount: Number(activeSub?.paidAmount || 0),
            balanceAmount: Number(activeSub?.balanceAmount || 0),
            totalAmount: Number(activeSub?.totalAmount || 0),
            dueStatus: daysRemaining !== null && daysRemaining < 0 ? 'Overdue' : 'Installment',
            daysOverdue: daysRemaining !== null && daysRemaining < 0 ? Math.abs(daysRemaining) : 0,
            trainer: m.assignedTrainer?.name || 'Not Assigned',
            trainerId: m.assignedTrainerId,
            joinDate: m.joinedDate.toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            }),
            visits: m._count.attendances,
            monthVisits: 0,
            notes: m.notes || '',
            gender: m.gender === 'FEMALE' ? 'Female' : m.gender === 'OTHER' ? 'Other' : 'Male',
            dateOfBirth: m.dob?.toISOString().split('T')[0],
            address: m.address || '',
            membershipHistory: m.subscriptions.map((sub, idx) => ({
              id: sub.id,
              planName: sub.plan?.name || 'Standard Plan',
              startDate: sub.startDate.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }),
              endDate: sub.endDate.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }),
              price: Number(sub.paidAmount || sub.totalAmount || 0),
              status: sub.status === 'ACTIVE' && sub.endDate >= now ? 'Active' : 'Expired',
              isCurrent: idx === 0,
            })),
          };
        })
        .filter((m) => {
          if (trainer && typeof trainer === 'string' && trainer !== 'All Trainers') {
            if (trainer === 'Not Assigned') {
              if (m.trainer !== 'Not Assigned') return false;
            } else if (m.trainer !== trainer) {
              return false;
            }
          }
          if (plan && typeof plan === 'string' && plan !== 'All Memberships') {
            if (m.plan !== plan) return false;
          }
          return true;
        });

      const pageNum = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
      const limitNum = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;

      const total = filteredMembers.length;
      const paginatedMembers = pageNum && limitNum
        ? filteredMembers.slice((pageNum - 1) * limitNum, pageNum * limitNum)
        : filteredMembers;

      return res.status(200).json({
        status: true,
        message: 'Members retrieved successfully',
        data: paginatedMembers,
        pagination: {
          total,
          page: pageNum || 1,
          limit: limitNum || total,
          totalPages: limitNum ? Math.ceil(total / limitNum) : 1,
        },
      });
    }

    if (req.method === 'POST') {
      try {
        await requireDiscountAllowed(req, req.body?.discount);
        const m = await createMember(db, req.user!.gymId, req.user!.id, req.body || {});
        return res.status(201).json({
          status: true,
          message: m.due > 0 ? `${m.name} (${m.memberCode}) was added. ₹${m.due.toLocaleString('en-IN')} is still due.` : `${m.name} (${m.memberCode}) was added.`,
          data: m,
        });
      } catch (e) {
        return sendTeamError(res, e, 'Could not add the member.');
      }
    }

    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (error) {
    LoggerInstance.error('Members API Error: %o', (error as Error)?.message || error);
    return res.status(500).json({
      status: false,
      message: (error as Error).message || 'Internal server error',
    });
  }
}

export default withGymAuth(withPermission((r) => (r.method === 'GET' ? 'members.view' : 'members.add'), withPlan({
  feature: 'member_management',
  limit: { key: 'Max Members', count: (req) => req.db!.member.count({ where: { status: { not: 'INACTIVE' } } }), noun: 'members' },
}, handler)));
