/**
 * GET  /api/v1/gymadmin/templates ?page&pageSize&search — the gym's shared workout templates
 * POST /api/v1/gymadmin/templates  TrainerWorkoutPayload — new template made by the gym admin
 * Gym admins only (they may edit any template). Plan: trainer_workouts.
 */
import type { NextApiResponse } from 'next';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { withPlan } from '@helpers/entitlements';
import { createTemplate, listTemplates } from '@/lib/trainer/service';
import { ok, parsePaging, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return ok(res, await listTemplates(req.db!, null, parsePaging(req.query, 20)));
    if (req.method === 'POST') return ok(res, await createTemplate(req.db!, null, req.body), 'Template saved.', 201);
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not load templates.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], withPlan({ feature: 'trainer_workouts' }, handler)));
