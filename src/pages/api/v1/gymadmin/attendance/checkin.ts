import { publishGymEvent } from '@/lib/realtime/gymEvents';
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';
import { readMemberQr } from '@/lib/auth/memberQr';
import { getGymEntitlements } from '@/lib/auth/entitlements';
import { checkInBlock, logActivity } from '@/lib/gymadmin/members/actions';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }

  try {
    const db = req.db!;
    const { memberId, memberName, phoneOrId, method } = req.body;

    let targetMember = null;

    if (memberId) {
      targetMember = await db.member.findUnique({
        where: { id: String(memberId) },
        include: {
          subscriptions: {
            where: { status: 'ACTIVE' },
            orderBy: { endDate: 'desc' },
            take: 1,
            include: { plan: true },
          },
        },
      });
    } else if (phoneOrId) {
      const raw = String(phoneOrId).trim();
      if (raw.startsWith('GYMENT-MQ:') && !(await getGymEntitlements(req.user!.gymId))?.enabledFeatures.attendance_qr) {
        return res.status(403).json({ status: false, code: 'FEATURE_NOT_IN_PLAN', message: 'QR check-in isn’t included in your plan.' });
      }
      // a scanned member card (QR) resolves to the member id
      const q = raw.startsWith('GYMENT-MQ:') ? readMemberQr(raw, req.user!.gymId) : raw;
      if (!q) return res.status(400).json({ status: false, message: 'This QR code isn’t valid for this gym. Search the member by name instead.' });
      targetMember = await db.member.findFirst({
        where: {
          OR: [{ phone: q }, { memberCode: q }, { id: q }],
        },
        include: {
          subscriptions: {
            where: { status: 'ACTIVE' },
            orderBy: { endDate: 'desc' },
            take: 1,
            include: { plan: true },
          },
        },
      });
    } else if (memberName) {
      targetMember = await db.member.findFirst({
        where: {
          OR: [
            { firstName: { contains: memberName.trim(), mode: 'insensitive' } },
            { lastName: { contains: memberName.trim(), mode: 'insensitive' } },
          ],
        },
        include: {
          subscriptions: {
            where: { status: 'ACTIVE' },
            orderBy: { endDate: 'desc' },
            take: 1,
            include: { plan: true },
          },
        },
      });
    }

    if (!targetMember) {
      return res.status(404).json({ status: false, message: 'Member not found for check-in' });
    }

    if (targetMember.status === 'INACTIVE' || targetMember.status === 'FROZEN') {
      return res.status(400).json({
        status: false,
        message: `Member ${targetMember.firstName} is currently marked as ${targetMember.status.toLowerCase()}. Please reactivate profile first.`,
      });
    }

    const block = await checkInBlock(db, targetMember.id);
    if (block) return res.status(400).json({ status: false, message: `${targetMember.firstName}: ${block}` });

    const now = new Date();
    const startOfToday = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)}T00:00:00+05:30`);

    const existingCheckin = await db.attendance.findFirst({
      where: {
        memberId: targetMember.id,
        checkIn: { gte: startOfToday },
      },
    });

    if (existingCheckin) {
      return res.status(400).json({
        status: false,
        message: `${targetMember.firstName} has already checked in today!`,
      });
    }

    const attMethod = method === 'qr' ? 'QR_CODE' : 'MANUAL';

    const newAttendance = await db.attendance.create({
      data: {
        memberId: targetMember.id,
        date: now,
        checkIn: now,
        method: attMethod,
        status: 'PRESENT',
      },
    });

    publishGymEvent(req.user!.gymId, { type: 'checkin', id: newAttendance.id, memberId: targetMember.id });
    await logActivity(db, targetMember.id, 'checkin', attMethod === 'QR_CODE' ? 'Checked in (QR)' : 'Checked in at the front desk', req.user!.name);

    const activeSub = targetMember.subscriptions[0];
    const planName = activeSub?.plan?.name || 'General';

    return res.status(201).json({
      status: true,
      message: 'Check-in successful',
      data: {
        id: newAttendance.id,
        memberId: targetMember.id,
        memberName: `${targetMember.firstName} ${targetMember.lastName}`.trim(),
        phone: targetMember.phone || '',
        avatar: targetMember.avatar || null,
        checkInTime: now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
        checkInDate: now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        plan: planName,
        status: 'Checked In',
        method: method || 'name',
      },
    });
  } catch (error) {
    LoggerInstance.error('Attendance Checkin Error: %o', (error as Error)?.message || error);
    return res.status(500).json({
      status: false,
      message: (error as Error).message || 'Internal server error',
    });
  }
}

export default withGymAuth(withPermission('checkin', withPlan({ feature: 'attendance_front_desk' }, handler)));
