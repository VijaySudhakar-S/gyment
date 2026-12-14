/** GET /api/v1/superadmin/gyms/:id/dealer · PUT { code } (empty code = remove the link) */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { gymDealer, linkGymToDealer } from '@/lib/dealer/admin';
import { okJson, sendDealerError } from '@/lib/dealer/http';
import { DEMO_GYM_LOCKED, isDemoGym } from '@/lib/demo/ids';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const gymId = String(req.query.id || '');
  try {
    if (req.method === 'GET') return okJson(res, await gymDealer(gymId));
    if (req.method === 'PUT' && (await isDemoGym(gymId))) return res.status(409).json({ status: false, message: DEMO_GYM_LOCKED });
    if (req.method === 'PUT') {
      const actor = (req as NextApiRequest & { user?: { id?: string } }).user?.id ?? null;
      return okJson(res, await linkGymToDealer(gymId, req.body?.code, actor), 'Saved');
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withSuperAdminAuth(handler);
