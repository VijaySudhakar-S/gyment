/** GET /api/v1/trainer/leaderboard — my members with the most check-in days this month. Plan: member_leaderboard (+ trainer_workouts). */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { myLeaderboard } from '@/lib/trainer/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await myLeaderboard(req.db!, req.trainer.id));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the leaderboard.');
  }
}

export default withTrainerAuth(handler, { feature: ['trainer_workouts', 'member_leaderboard'] });
