/** POST { rows, commit } — check (commit=false) or import (commit=true) members from a spreadsheet. Owner only, up to 500 rows per call. */
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { importMembers } from '@/lib/gymadmin/members/import';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    if (req.user!.role !== 'GYM_ADMIN') throw new TeamError('Only the gym owner can import members.', 403);
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) throw new TeamError('No rows to import.', 400);
    if (rows.length > 500) throw new TeamError('Import up to 500 members at a time.', 400);
    return ok(res, await importMembers(req.db!, req.user!.gymId, rows, req.body?.commit === true));
  } catch (e) {
    return sendTeamError(res, e, 'Could not import members.');
  }
}

export default withGymAuth(withPlan({ feature: 'member_management' }, handler));
