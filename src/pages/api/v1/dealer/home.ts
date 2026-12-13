/** GET /api/v1/dealer/home */
import type { NextApiResponse } from 'next';
import { withDealerAuth, type DealerAuthRequest } from '@/lib/auth/dealerAuth';
import { dealerHome } from '@/lib/dealer/service';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: DealerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await dealerHome(req.dealer.id));
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withDealerAuth(handler);
