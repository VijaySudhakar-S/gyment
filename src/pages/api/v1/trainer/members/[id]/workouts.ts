/** POST /api/v1/trainer/members/:id/workouts  TrainerWorkoutPayload — new plan for an assigned member. Plan: trainer_workouts. */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { createWorkout } from '@/lib/trainer/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, await createWorkout(req.db!, req.trainer, String(req.query.id || ''), req.body), 'Workout plan created.', 201);
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the workout plan.');
  }
}

export default withTrainerAuth(handler, { feature: 'trainer_workouts' });
