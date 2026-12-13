/** GET /api/v1/superadmin/dealers/payout-slip?id= → one payout statement */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { payoutSlip } from '@/lib/dealer/extras';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await payoutSlip(String(req.query.id || ''), null));
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withSuperAdminAuth(handler);
