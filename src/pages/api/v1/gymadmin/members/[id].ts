import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { deleteMember, updateMember } from '@/lib/gymadmin/members/service';
import { sendTeamError } from '@/lib/gymadmin/http';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';
import { generateUniqueInvoiceNumber } from '@/utils/invoiceHelper';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    const db = req.db!;
    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({ status: false, message: 'Invalid member ID' });
    }

    if (req.method === 'GET') {
      const member = await db.member.findUnique({
        where: { id },
        include: {
          assignedTrainer: true,
          subscriptions: {
            orderBy: { endDate: 'desc' },
            include: {
              plan: true,
              payments: {
                orderBy: { paymentDate: 'desc' },
              },
            },
          },
          attendances: {
            orderBy: { date: 'desc' },
            take: 20,
          },
          payments: {
            orderBy: { paymentDate: 'desc' },
            take: 20,
          },
          _count: {
            select: { attendances: true },
          },
        },
      });

      if (!member) {
        return res.status(404).json({ status: false, message: 'Member not found' });
      }

      const activeSub = member.subscriptions[0];
      const now = new Date();
      const daysRemaining = activeSub?.endDate
        ? Math.ceil((activeSub.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        : null;

      let displayStatus: 'Active' | 'Expiring Soon' | 'Expired' | 'Inactive' = 'Active';
      if (member.status === 'INACTIVE' || member.status === 'FROZEN') {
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
        displayStatus = member.status === 'ACTIVE' ? 'Active' : 'Inactive';
      }

      const formattedStartDate = activeSub?.startDate
        ? activeSub.startDate.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : member.joinedDate.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          });

      const formattedExpiryDate = activeSub?.endDate
        ? activeSub.endDate.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : '—';

      const formattedJoinDate = member.joinedDate.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      return res.status(200).json({
        status: true,
        message: 'Member details retrieved',
        data: {
          id: member.id,
          name: `${member.firstName} ${member.lastName}`.trim(),
          phone: member.phone,
          email: member.email || '',
          plan: activeSub?.plan?.name || 'No Plan',
          planId: activeSub?.planId,
          start: formattedStartDate,
          expiry: formattedExpiryDate,
          status: displayStatus,
          daysRemaining: daysRemaining ?? 0,
          payment: activeSub?.balanceAmount && Number(activeSub.balanceAmount) > 0 ? 'Pending' : 'Paid',
          paidAmount: Number(activeSub?.paidAmount || 0),
          balanceAmount: Number(activeSub?.balanceAmount || 0),
          totalAmount: Number(activeSub?.totalAmount || 0),
          trainer: member.assignedTrainer?.name || 'Not Assigned',
          trainerId: member.assignedTrainerId,
          joinDate: formattedJoinDate,
          visits: member._count.attendances,
          monthVisits: 0,
          notes: member.notes || '',
          gender: member.gender === 'FEMALE' ? 'Female' : member.gender === 'OTHER' ? 'Other' : 'Male',
          dateOfBirth: member.dob ? member.dob.toISOString().split('T')[0] : '',
          address: member.address || '',
          membershipHistory: member.subscriptions.map((sub, idx) => {
            const isSubPending = sub.balanceAmount && Number(sub.balanceAmount) > 0;
            const latestSubPayment = sub.payments && sub.payments[0];
            const payMethodDisplay = latestSubPayment
              ? latestSubPayment.paymentMethod === 'BANK_TRANSFER'
                ? 'Bank Transfer'
                : latestSubPayment.paymentMethod.charAt(0) + latestSubPayment.paymentMethod.slice(1).toLowerCase()
              : 'Cash';

            return {
              id: sub.id,
              planId: sub.planId,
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
              rawStartDate: sub.startDate.toISOString().split('T')[0],
              rawEndDate: sub.endDate.toISOString().split('T')[0],
              price: Number(sub.paidAmount || sub.totalAmount || 0),
              totalAmount: Number(sub.totalAmount || 0),
              paidAmount: Number(sub.paidAmount || 0),
              balanceAmount: Number(sub.balanceAmount || 0),
              status: sub.status === 'ACTIVE' && sub.endDate >= now ? 'Active' : 'Expired',
              paymentStatus: isSubPending ? 'Pending' : 'Paid',
              paymentMethod: payMethodDisplay,
              isCurrent: idx === 0,
            };
          }),
        },
      });
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      try {
        const r = await updateMember(db, req.user!.gymId, id, req.body || {});
        return res.status(200).json({ status: true, message: `${r.name} was updated.`, data: r });
      } catch (e) {
        return sendTeamError(res, e, 'Could not update the member.');
      }
    }

    if (req.method === 'DELETE') {
      try {
        const r = await deleteMember(db, req.user!.gymId, id);
        return res.status(200).json({ status: true, message: `${r.name} was deleted.`, data: r });
      } catch (e) {
        return sendTeamError(res, e, 'Could not delete the member.');
      }
    }

    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (error) {
    LoggerInstance.error('Member By ID Error: %o', (error as Error)?.message || error);
    return res.status(500).json({
      status: false,
      message: (error as Error).message || 'Internal server error',
    });
  }
}

export default withGymAuth(withPermission((r) => (r.method === 'GET' ? 'members.view' : r.method === 'DELETE' ? 'members.delete' : 'members.edit'), withPlan({ feature: 'member_management' }, handler)));
