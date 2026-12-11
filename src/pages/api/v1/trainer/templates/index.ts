/**
 * GET  /api/v1/trainer/templates ?page&pageSize&search — shared workout templates (newest first)
 * POST /api/v1/trainer/templates  TrainerWorkoutPayload — save a new template
 * Plan: trainer_workouts.
 */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { createTemplate, listTemplates } from '@/lib/trainer/service';
import { ok, parsePaging, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return ok(res, await listTemplates(req.db!, req.trainer.id, parsePaging(req.query, 20)));
    if (req.method === 'POST') return ok(res, await createTemplate(req.db!, req.trainer.id, req.body), 'Template saved.', 201);
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not load templates.');
  }
}

export default withTrainerAuth(handler, { feature: 'trainer_workouts' });
