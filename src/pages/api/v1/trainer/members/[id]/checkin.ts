/**
 * POST /api/v1/trainer/members/:id/checkin — check in an assigned member for today.
 * Plan: trainer_workouts. Only when the gym owner allows it (Settings → Staff permissions → Trainers).
 */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { assertMyMember } from '@/lib/trainer/service';
import { getStaffPermissions } from '@/lib/gymadmin/permissions';
import { publishGymEvent } from '@/lib/realtime/gymEvents';
import { checkIn } from '@/lib/gymadmin/members/actions';
import { InputError, ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const db = req.db!;
  const memberId = String(req.query.id || '');
  try {
    if (!(await getStaffPermissions(db)).trainer.checkin) {
      throw new InputError('Checking members in is turned off for trainers. Ask the gym owner to allow it in Settings → Staff permissions.', 403, null, 'NO_PERMISSION');
    }
    await assertMyMember(db, req.trainer.id, memberId);
    const c = await checkIn(db, memberId, req.trainer.name, {}, 'trainer');
    publishGymEvent(req.user!.gymId, { type: 'checkin', id: c.id, memberId });
    return ok(res, c, 'Checked in.', 201);
  } catch (e) {
    return sendTeamError(res, e, 'Could not check this member in.');
  }
}

export default withTrainerAuth(handler, { feature: 'trainer_workouts' });
