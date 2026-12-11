/**
 * GET   /api/v1/trainer/members/:id — one assigned member: goal, health, visits, notes, workouts (+ measurements with member_progress)
 * PATCH /api/v1/trainer/members/:id — { goal?, medicalNotes? } (health notes only when the gym owner allows it)
 * Plan: trainer_workouts. Assigned members only.
 */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { getMyMember, trainerFeatures, updateMyMember } from '@/lib/trainer/service';
import { getStaffPermissions } from '@/lib/gymadmin/permissions';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  const id = String(req.query.id || '');
  try {
    if (req.method === 'GET') return ok(res, await getMyMember(req.db!, { ...req.trainer, userId: req.user!.id }, id, trainerFeatures(req.entitlements)));
    if (req.method === 'PATCH') {
      const health = (await getStaffPermissions(req.db!)).trainer.health;
      return ok(res, await updateMyMember(req.db!, req.trainer, id, req.body || {}, health), 'Saved.');
    }
    res.setHeader('Allow', ['GET', 'PATCH']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not load this member.');
  }
}

export default withTrainerAuth(handler, { feature: 'trainer_workouts' });
