import { publishGymEvent } from '@/lib/realtime/gymEvents';
import type { NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { withMemberAuth, MemberAuthRequest } from '@/lib/auth/memberAuth';
import { verifyGymQrToken } from '@/lib/auth/gymQr';
import { checkInBlock, logActivity } from '@/lib/gymadmin/members/actions';

/**
 * POST /api/v1/member/attendance/checkin  { qrToken }
 * Member scans the gym's entrance QR (signed per gym) to mark attendance.
 */
async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }

  try {
    const { qrToken } = req.body || {};
    if (!qrToken || typeof qrToken !== 'string') {
      return res.status(400).json({ status: false, message: 'Scan the QR code at your gym entrance to check in.' });
    }
    // demo: the person showing it can't scan a QR on the same phone
    const demoTap = req.member.demo && qrToken === 'demo';
    if (!demoTap && !verifyGymQrToken(qrToken, req.member.gymId)) {
      return res.status(400).json({ status: false, message: "This QR code isn't for your gym. Please scan the code at your gym's entrance." });
    }

    const db = req.db;
    const now = new Date();
    const member = await db.member.findUnique({
      where: { id: req.member.id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        status: true,
        subscriptions: {
          where: { status: 'ACTIVE', endDate: { gte: now } },
          orderBy: { endDate: 'desc' },
          take: 1,
          select: { endDate: true, plan: { select: { name: true } } },
        },
      },
    });

    if (!member) return res.status(404).json({ status: false, message: 'Member record not found.' });
    if (member.status !== 'ACTIVE') {
      return res.status(403).json({ status: false, message: 'Your membership is not active. Please contact the front desk.' });
    }
    const sub = member.subscriptions[0];
    if (!sub) {
      return res.status(403).json({ status: false, message: 'Your membership has expired. Please renew at the front desk.' });
    }

    // a quick double scan sends two requests: only the first one goes through
    if (inFlight.has(member.id)) return res.status(409).json({ status: false, message: 'Checking you in… please wait.' });
    inFlight.add(member.id);
    try {
    const block = await checkInBlock(db, member.id);
    if (block) return res.status(403).json({ status: false, message: `${block} Please contact the front desk.` });

    // India calendar day, whatever the server's time zone
    const startOfToday = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)}T00:00:00+05:30`);
    const existing = await db.attendance.findFirst({
      where: { memberId: member.id, checkIn: { gte: startOfToday } },
      select: { checkIn: true },
    });
    if (existing) {
      const t = existing.checkIn.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
      return res.status(409).json({ status: false, message: `You already checked in today at ${t}.` });
    }

    const attendance = await db.attendance.create({
      data: { memberId: member.id, date: now, checkIn: now, method: 'QR_CODE', status: 'PRESENT' },
    });
    publishGymEvent(req.member.gymId, { type: 'checkin', id: attendance.id, memberId: member.id });
    await logActivity(db, member.id, 'checkin', 'Checked in by scanning the entrance QR', `${member.firstName} (member app)`);

    return res.status(201).json({
      status: true,
      message: `Welcome to ${req.member.gymName}! You're checked in.`,
      data: {
        id: attendance.id,
        memberId: member.id,
        memberName: `${member.firstName} ${member.lastName}`.trim(),
        checkInTime: now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }),
        checkInDate: now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }),
        plan: sub.plan?.name || 'Membership',
        gymName: req.member.gymName,
        status: 'Checked In',
      },
    });
    } finally {
      inFlight.delete(member.id);
    }
  } catch (error) {
    LoggerInstance.error('Member checkin error: %o', (error as Error)?.message || error);
    return res.status(500).json({ status: false, message: 'Check-in failed. Please try again.' });
  }
}

/** Members with a check-in request running right now (one server). */
const inFlight = new Set<string>();

export default withMemberAuth(handler, { feature: 'attendance_qr' });
