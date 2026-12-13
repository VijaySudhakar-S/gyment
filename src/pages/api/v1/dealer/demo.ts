/** POST /api/v1/dealer/demo → a read-only session of the demo gym (owner view) to show gym owners. */
import type { NextApiResponse } from 'next';
import { withDealerAuth, type DealerAuthRequest } from '@/lib/auth/dealerAuth';
import { demoSession } from '@/lib/dealer/service';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: DealerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await demoSession());
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withDealerAuth(handler);
