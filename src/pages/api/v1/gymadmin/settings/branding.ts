/** GET / PUT /api/v1/gymadmin/settings/branding — logo + accent colour (custom branding plan feature; owner only to change). */
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getBranding, saveBranding } from '@/lib/gymadmin/settings/service';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return ok(res, await getBranding(req.db!));
    if (req.method === 'PUT') {
      if (req.user!.role !== 'GYM_ADMIN') throw new TeamError('Only the gym owner can change branding.', 403);
      return ok(res, await saveBranding(req.db!, req.body || {}), 'Branding saved.');
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save branding.');
  }
}

export default withGymAuth(withPlan({ feature: 'custom_branding', featureMethods: ['PUT'] }, handler));
