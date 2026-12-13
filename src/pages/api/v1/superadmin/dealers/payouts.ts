/** GET /api/v1/superadmin/dealers/payouts → partners with money ready to pay (≥ minimum payout) */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { payoutsDue } from '@/lib/dealer/admin';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await payoutsDue());
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withSuperAdminAuth(handler);
