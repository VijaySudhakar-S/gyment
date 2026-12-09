/**
 * GET  /api/v1/gymadmin/trainers  ?page&pageSize&search&status=all|active|on_leave|inactive
 *      ?view=options → light list of active/on-leave trainers for dropdowns (members page)
 * POST /api/v1/gymadmin/trainers  CreateTrainerPayload
 * Reading: gym admin + front desk. Changing: gym admin only.
 */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { createTrainer, listTrainers, trainerOptions } from '@/lib/gymadmin/team/trainers';
import { ok, parsePaging, pick, sendTeamError } from '@/lib/gymadmin/team/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  const db = req.db!;
  const { gymId, role } = req.user!;
  try {
    if (req.method === 'GET') {
      if (req.query.view === 'options') return ok(res, await trainerOptions(db));
      const p = parsePaging(req.query);
      return ok(res, await listTrainers(db, gymId, { ...p, status: pick(req.query.status, ['all', 'active', 'on_leave', 'inactive'] as const, 'all') }), 'Trainers fetched');
    }
    if (req.method === 'POST') {
      if (role !== 'GYM_ADMIN') return res.status(403).json({ status: false, message: 'Only a gym admin can add trainers.' });
      const { trainer, linkedExisting } = await createTrainer(db, gymId, req.body || {});
      return ok(res, trainer, linkedExisting ? `${trainer.name}'s existing Gyment account was linked. They sign in with their current password.` : `${trainer.name} was added. They can sign in now.`, 201);
    }
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the trainer. Please try again.');
  }
}

export default withGymAuth(withPermission((r) => (r.method === 'GET' ? 'trainers.view' : null), withGymRole(['GYM_ADMIN', 'RECEPTIONIST'], withPlan({ feature: 'trainers' }, handler))));
