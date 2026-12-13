/** PUT /api/v1/dealer/leads/:id · DELETE */
import type { NextApiResponse } from 'next';
import { withDealerAuth, type DealerAuthRequest } from '@/lib/auth/dealerAuth';
import { deleteLead, saveLead } from '@/lib/dealer/service';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: DealerAuthRequest, res: NextApiResponse) {
  const id = String(req.query.id || '');
  try {
    if (req.method === 'PUT') return okJson(res, await saveLead(req.dealer.id, req.body || {}, id), 'Saved');
    if (req.method === 'DELETE') return okJson(res, await deleteLead(req.dealer.id, id), 'Removed');
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withDealerAuth(handler);
