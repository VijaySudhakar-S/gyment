/** POST /api/v1/superadmin/dealers/:id/pay { reference, method?, tds?, paidAt?, note? } → mark ready commissions paid */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { markPaid } from '@/lib/dealer/admin';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const actor = (req as NextApiRequest & { user?: { id?: string } }).user?.id ?? null;
    return okJson(res, await markPaid(String(req.query.id || ''), req.body || {}, actor), 'Payout saved');
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withSuperAdminAuth(handler);
