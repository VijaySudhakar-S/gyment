/** GET ?tab=today|open|joined|lost&search= · POST — add an enquiry. Owner and front desk. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { createEnquiry, listEnquiries } from '@/lib/gymadmin/enquiries/service';
import { ok, parsePaging, pick, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.user!.role === 'TRAINER') throw new TeamError('Trainers can’t see enquiries.', 403);
    const pg = parsePaging(req.query, 10);
    if (req.method === 'GET') return ok(res, await listEnquiries(req.db!, pick(req.query.tab, ['today', 'open', 'joined', 'lost'] as const, 'today'), String(req.query.search ?? '').slice(0, 80), pg.page, pg.pageSize));
    if (req.method === 'POST') return ok(res, await createEnquiry(req.db!, req.user!.name ?? '', req.body ?? {}), 'Enquiry added', 201);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the enquiry.');
  }
}

export default withGymAuth(withPermission('enquiries', handler));
