/** GET /api/v1/dealer/earnings?cursor=  (commission history, newest first) + payouts */
import type { NextApiResponse } from 'next';
import { withDealerAuth, type DealerAuthRequest } from '@/lib/auth/dealerAuth';
import { dealerEarnings, dealerPayouts, dealerTotals } from '@/lib/dealer/service';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: DealerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
    const [list, payouts, totals] = await Promise.all([dealerEarnings(req.dealer.id, cursor), cursor ? Promise.resolve(null) : dealerPayouts(req.dealer.id), dealerTotals(req.dealer.id)]);
    return okJson(res, { ...list, payouts, totals });
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withDealerAuth(handler);
