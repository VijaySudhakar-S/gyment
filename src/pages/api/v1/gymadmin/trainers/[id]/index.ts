/**
 * GET    /api/v1/gymadmin/trainers/:id
 * PUT    /api/v1/gymadmin/trainers/:id   UpdateTrainerPayload (PATCH accepted too)
 * DELETE /api/v1/gymadmin/trainers/:id   members become unassigned, login removed
 */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { getTrainer, removeTrainer, updateTrainer } from '@/lib/gymadmin/team/trainers';
import { ok, sendTeamError } from '@/lib/gymadmin/team/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  const db = req.db!;
  const { gymId, role } = req.user!;
  const id = String(req.query.id || '');
  try {
    if (req.method === 'GET') return ok(res, await getTrainer(db, gymId, id));
    if (role !== 'GYM_ADMIN') return res.status(403).json({ status: false, message: 'Only a gym admin can change trainers.' });
    if (req.method === 'PUT' || req.method === 'PATCH') {
      const t = await updateTrainer(db, gymId, id, req.body || {});
      return ok(res, t, `${t.name} was updated.`);
    }
    if (req.method === 'DELETE') {
      const r = await removeTrainer(db, gymId, id);
      return ok(res, r, r.unassignedMembers ? `${r.name} was removed. ${r.unassignedMembers} member(s) are now unassigned.` : `${r.name} was removed.`);
    }
    res.setHeader('Allow', ['GET', 'PUT', 'PATCH', 'DELETE']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (e) {
    return sendTeamError(res, e, 'Could not update the trainer. Please try again.');
  }
}

export default withGymAuth(withPermission((r) => (r.method === 'GET' ? 'trainers.view' : null), withGymRole(['GYM_ADMIN', 'RECEPTIONIST'], withPlan({ feature: 'trainers' }, handler))));
