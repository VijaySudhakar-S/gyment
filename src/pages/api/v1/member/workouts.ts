import type { NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { withMemberAuth, MemberAuthRequest } from '@/lib/auth/memberAuth';

/** GET /api/v1/member/workouts → the signed-in member's active workout plans. */
async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const list = await (req.db as any).workoutPlan.findMany({
      where: { memberId: req.member.id, isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, notes: true, exercises: true, updatedAt: true, trainer: { select: { name: true } } },
    });
    return res.status(200).json({ status: true, data: list });
  } catch (error: any) {
    LoggerInstance.error('Member workouts error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: 'Could not load your workouts.' });
  }
}

export default withMemberAuth(handler, { feature: 'trainer_workouts' });
