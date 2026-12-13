/**
 * GET   /api/v1/dealer/profile
 * PATCH /api/v1/dealer/profile { email?, area?, upiId?, pan? }
 * POST  /api/v1/dealer/profile { currentPin, pin, confirmPin }  → change PIN
 */
import type { NextApiResponse } from 'next';
import { withDealerAuth, type DealerAuthRequest } from '@/lib/auth/dealerAuth';
import { changeDealerPin } from '@/lib/dealer/auth';
import { dealerProfile, updateDealerProfile } from '@/lib/dealer/service';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: DealerAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return okJson(res, await dealerProfile(req.dealer.id));
    if (req.method === 'PATCH') return okJson(res, await updateDealerProfile(req.dealer.id, req.body || {}), 'Saved');
    if (req.method === 'POST') return okJson(res, await changeDealerPin(req.dealer.id, req.body || {}), 'PIN changed');
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withDealerAuth(handler);
