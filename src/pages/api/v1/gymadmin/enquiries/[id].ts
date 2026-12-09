/** PATCH — contacted / lost / reopen / joined / edit · DELETE — remove. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { actOnEnquiry, deleteEnquiry } from '@/lib/gymadmin/enquiries/service';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.user!.role === 'TRAINER') throw new TeamError('Trainers can’t change enquiries.', 403);
    const id = String(req.query.id);
    if (req.method === 'PATCH') return ok(res, await actOnEnquiry(req.db!, id, req.body), 'Saved');
    if (req.method === 'DELETE') {
      await deleteEnquiry(req.db!, id);
      return ok(res, null, 'Enquiry deleted');
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not update the enquiry.');
  }
}

export default withGymAuth(withPermission('enquiries', handler));
