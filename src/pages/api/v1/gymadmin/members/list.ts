/**
 * GET /api/v1/gymadmin/members/list
 *   ?page&pageSize&search&state=all|active|expiring|expired|no_plan|inactive&planId&trainerId(|none)&dues=all|yes
 * Server-side filtering + paging with per-state counts (Members page).
 */
import { getGymEntitlements } from '@helpers/entitlements';
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { listMembers } from '@/lib/gymadmin/members/service';
import { ok, parsePaging, pick, sendTeamError } from '@/lib/gymadmin/http';

const one = (v: unknown) => String(Array.isArray(v) ? v[0] : (v ?? '')).trim().slice(0, 64);

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const p = parsePaging(req.query, 10);
    return ok(
      res,
      await listMembers(req.db!, {
        ...p,
        state: pick(req.query.state, ['all', 'active', 'expiring', 'expired', 'no_plan', 'inactive', 'frozen'] as const, 'all'),
        dues: pick(req.query.dues, ['all', 'yes'] as const, 'all'),
        workout: pick(req.query.workout, ['all', 'none'] as const, 'all'),
        app: pick(req.query.app, ['all', 'none'] as const, 'all'),
        planId: one(req.query.planId),
        trainerId: one(req.query.trainerId),
      }, (await getGymEntitlements(req.user!.gymId))?.enabledFeatures.member_app ? { gymId: req.user!.gymId } : null),
    );
  } catch (e) {
    return sendTeamError(res, e, 'Could not load members.');
  }
}

export default withGymAuth(withPermission('members.view', withPlan({ feature: 'member_management' }, handler)));
