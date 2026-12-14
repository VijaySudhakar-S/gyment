/**
 * POST /api/v1/dealer/demo { gymName, ownerName?, phone? }
 * → opens the partner's own demo gym under the client's gym name (created the first time).
 */
import type { NextApiResponse } from 'next';
import { withDealerAuth, type DealerAuthRequest } from '@/lib/auth/dealerAuth';
import { openDemo } from '@/lib/dealer/service';
import { okJson } from '@/lib/dealer/http';
import { sendDemoError } from '@/lib/demo/http';
import { addHit, hitsIn } from '@/lib/http/rateLimit';

async function handler(req: DealerAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const key = `demo:open:${req.dealer.id}`;
  if (hitsIn(key, 60_000) >= 6) return res.status(429).json({ status: false, message: 'Please wait a minute and try again.' });
  addHit(key);
  try {
    return okJson(res, await openDemo(req.dealer.id, req.body || {}));
  } catch (e) {
    return sendDemoError(res, e, 'Could not open the demo. Please try again.');
  }
}
export default withDealerAuth(handler);
