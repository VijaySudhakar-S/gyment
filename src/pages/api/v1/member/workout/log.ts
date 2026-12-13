/**
 * POST   /api/v1/member/workout/log { planId, exercise, sets?, reps?, weight? } → tick for today
 * DELETE /api/v1/member/workout/log?id=…                                       → untick (today only)
 * Plan: workout logging. The trainer sees these in the member's Logs tab.
 */
import type { NextApiResponse } from 'next';
import { withMemberAuth, type MemberAuthRequest } from '@/lib/auth/memberAuth';
import { logExercise, unlogExercise } from '@/lib/member-app/service';
import { okJson, sendMemberError } from '@/lib/member-app/http';

async function handler(req: MemberAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'POST') return okJson(res, await logExercise(req.db, req.member.id, req.body || {}), 'Logged', 201);
    if (req.method === 'DELETE') return okJson(res, await unlogExercise(req.db, req.member.id, String(req.query.id || '')), 'Removed');
    res.setHeader('Allow', ['POST', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendMemberError(res, e, 'Not saved. Please try again.');
  }
}

export default withMemberAuth(handler, { feature: ['trainer_workouts', 'workout_logging'] });
