/** GET /api/v1/dealer/leads · POST { gymName, ownerName?, phone?, area?, status?, note?, followUpOn? } */
import type { NextApiResponse } from 'next';
import { withDealerAuth, type DealerAuthRequest } from '@/lib/auth/dealerAuth';
import { dealerLeads, saveLead } from '@/lib/dealer/service';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: DealerAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return okJson(res, await dealerLeads(req.dealer.id));
    if (req.method === 'POST') return okJson(res, await saveLead(req.dealer.id, req.body || {}), 'Saved', 201);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withDealerAuth(handler);
