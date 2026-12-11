/** GET /api/v1/trainer/me — the signed-in trainer, their gym and what the gym's plan turns on. */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { getMe } from '@/lib/trainer/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return ok(res, { ...(await getMe(req.db!, req.user!.gymId, req.trainer.id, req.entitlements)), asAdmin: req.user!.role === 'GYM_ADMIN' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not load your profile.');
  }
}

export default withTrainerAuth(handler);
