/**
 * GET  /api/v1/superadmin/dealers/:id
 * POST /api/v1/superadmin/dealers/:id { action: approve | reject | suspend | resume | reset_pin, reason? }
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { dealerDetail, resetDealerPin, setDealerStatus } from '@/lib/dealer/admin';
import { updateDealerByAdmin } from '@/lib/dealer/extras';
import { okJson, sendDealerError } from '@/lib/dealer/http';

const actor = (req: NextApiRequest) => (req as NextApiRequest & { user?: { id?: string } }).user?.id ?? null;

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const id = String(req.query.id || '');
  try {
    if (req.method === 'GET') return okJson(res, await dealerDetail(id));
    if (req.method === 'PATCH') return okJson(res, await updateDealerByAdmin(id, req.body || {}, actor(req)), 'Saved');
    if (req.method === 'POST' && req.body?.action === 'reset_pin') return okJson(res, await resetDealerPin(id, actor(req)), 'New PIN made');
    if (req.method === 'POST') return okJson(res, await setDealerStatus(id, req.body?.action, req.body?.reason, actor(req)), 'Saved');
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withSuperAdminAuth(handler);
