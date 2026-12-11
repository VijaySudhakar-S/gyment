/** PUT / DELETE /api/v1/trainer/templates/:id — only the trainer who made it. Plan: trainer_workouts. */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { deleteTemplate, updateTemplate } from '@/lib/trainer/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  const id = String(req.query.id || '');
  try {
    if (req.method === 'PUT') return ok(res, await updateTemplate(req.db!, req.trainer.id, id, req.body), 'Template updated.');
    if (req.method === 'DELETE') return ok(res, await deleteTemplate(req.db!, req.trainer.id, id), 'Template deleted.');
    res.setHeader('Allow', ['PUT', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the template.');
  }
}

export default withTrainerAuth(handler, { feature: 'trainer_workouts' });
