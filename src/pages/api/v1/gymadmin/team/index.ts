/** GET /api/v1/gymadmin/team ?page&pageSize&search&status=all|active|inactive — trainers, front desk and admins in one list. Gym admins only. */
import type { NextApiResponse } from 'next';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { getGymEntitlements } from '@helpers/entitlements';
import { listTeam } from '@/lib/gymadmin/team/team';
import { ok, parsePaging, pick, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const ent = await getGymEntitlements(req.user!.gymId);
    const p = parsePaging(req.query);
    return ok(res, await listTeam(req.db!, req.user!.gymId, req.user!.id, !!ent?.enabledFeatures.trainers, { ...p, status: pick(req.query.status, ['all', 'active', 'inactive'] as const, 'all') }));
  } catch (e) {
    return sendTeamError(res, e, 'Could not load your team.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], handler));
