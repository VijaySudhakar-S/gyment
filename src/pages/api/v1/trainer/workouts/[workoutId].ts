/** PUT / DELETE /api/v1/trainer/workouts/:workoutId — change or remove a workout plan of an assigned member. Plan: trainer_workouts. */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { deleteWorkout, updateWorkout } from '@/lib/trainer/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  const id = String(req.query.workoutId || '');
  try {
    if (req.method === 'PUT' || req.method === 'PATCH') return ok(res, await updateWorkout(req.db!, req.trainer, id, req.body), 'Workout plan updated.');
    if (req.method === 'DELETE') return ok(res, await deleteWorkout(req.db!, req.trainer, id), 'Workout plan deleted.');
    res.setHeader('Allow', ['PUT', 'PATCH', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the workout plan.');
  }
}

export default withTrainerAuth(handler, { feature: 'trainer_workouts' });
