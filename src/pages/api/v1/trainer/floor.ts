/**
 * GET /api/v1/trainer/floor            — today's check-ins (one row per member)
 * GET /api/v1/trainer/floor?search=ab  — find any member by name or member code
 * Plan: trainers. Names and membership state only — no phone numbers or money.
 */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { getFloor, lookupMembers } from '@/lib/trainer/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const assignments = !!req.entitlements.enabledFeatures.trainer_workouts;
    const search = String(Array.isArray(req.query.search) ? req.query.search[0] : req.query.search ?? '');
    if (search) return ok(res, await lookupMembers(req.db!, req.trainer.id, search, assignments));
    return ok(res, await getFloor(req.db!, req.trainer.id, assignments));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the gym floor.');
  }
}

export default withTrainerAuth(handler);
