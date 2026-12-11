/** PUT / DELETE /api/v1/gymadmin/templates/:id — the gym admin can change any template. Plan: trainer_workouts. */
import type { NextApiResponse } from 'next';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { withPlan } from '@helpers/entitlements';
import { deleteTemplate, updateTemplate } from '@/lib/trainer/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  const id = String(req.query.id || '');
  try {
    if (req.method === 'PUT') return ok(res, await updateTemplate(req.db!, null, id, req.body), 'Template updated.');
    if (req.method === 'DELETE') return ok(res, await deleteTemplate(req.db!, null, id), 'Template deleted.');
    res.setHeader('Allow', ['PUT', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the template.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], withPlan({ feature: 'trainer_workouts' }, handler)));
