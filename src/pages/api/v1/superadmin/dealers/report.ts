/** GET /api/v1/superadmin/dealers/report → partner vs direct revenue (12 months) + top partners */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { partnerReport } from '@/lib/dealer/extras';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await partnerReport());
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withSuperAdminAuth(handler);
