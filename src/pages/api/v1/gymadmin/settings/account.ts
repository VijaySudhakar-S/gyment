/** GET / PUT /api/v1/gymadmin/settings/account — the signed-in person's own name, email, mobile. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getAccount, saveAccount } from '@/lib/gymadmin/settings/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return ok(res, await getAccount(req.user!.id, req.user!.role));
    if (req.method === 'PUT') return ok(res, await saveAccount(req.user!.id, req.body || {}), 'Your details are saved.');
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save your details.');
  }
}

export default withGymAuth(handler);
