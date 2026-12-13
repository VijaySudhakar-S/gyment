/** GET /api/v1/dealer/payout-slip?id= → the partner's own payout statement */
import type { NextApiResponse } from 'next';
import { withDealerAuth, type DealerAuthRequest } from '@/lib/auth/dealerAuth';
import { payoutSlip } from '@/lib/dealer/extras';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: DealerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await payoutSlip(String(req.query.id || ''), req.dealer.id));
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withDealerAuth(handler);
