/**
 * POST   /api/v1/trainer/members/:id/measurements  TrainerMeasurementPayload
 * DELETE /api/v1/trainer/members/:id/measurements  { measurementId }
 * Plan: member_progress (with trainer_workouts for assignments). Assigned members only.
 */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { assertMyMember } from '@/lib/trainer/service';
import { addMeasurement, deleteMeasurement } from '@/lib/gymadmin/members/actions';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  const db = req.db!;
  const memberId = String(req.query.id || '');
  try {
    await assertMyMember(db, req.trainer.id, memberId);
    if (req.method === 'POST') return ok(res, await addMeasurement(db, memberId, req.trainer.name, req.body || {}), 'Measurements saved.', 201);
    if (req.method === 'DELETE') {
      const measurementId = String(req.body?.measurementId ?? req.query.measurementId ?? '');
      return ok(res, await deleteMeasurement(db, memberId, { measurementId }), 'Entry deleted.');
    }
    res.setHeader('Allow', ['POST', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the measurements.');
  }
}

export default withTrainerAuth(handler, { feature: ['trainer_workouts', 'member_progress'] });
