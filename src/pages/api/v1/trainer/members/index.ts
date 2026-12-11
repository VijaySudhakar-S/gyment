/** GET /api/v1/trainer/members ?page&pageSize&search&filter=all|no_workout|inactive — members assigned to me. Plan: trainer_workouts. */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { listMyMembers } from '@/lib/trainer/service';
import { ok, parsePaging, pick, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const p = parsePaging(req.query, 20);
    return ok(res, await listMyMembers(req.db!, req.trainer.id, { ...p, filter: pick(req.query.filter, ['all', 'no_workout', 'inactive'] as const, 'all') }));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load your members.');
  }
}

export default withTrainerAuth(handler, { feature: 'trainer_workouts' });
