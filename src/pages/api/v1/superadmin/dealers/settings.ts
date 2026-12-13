/** GET /api/v1/superadmin/dealers/settings · PUT { enabled, rate1..3, tier2Gyms, tier3Gyms, bonus, holdDays, minPayout, months, demoGymId } */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { demoGymChoices, saveDealerSettings } from '@/lib/dealer/admin';
import { getDealerSettings } from '@/lib/dealer/commission';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const [settings, gyms] = await Promise.all([getDealerSettings(), demoGymChoices()]);
      return okJson(res, { settings, gyms });
    }
    if (req.method === 'PUT') {
      const actor = (req as NextApiRequest & { user?: { id?: string } }).user?.id ?? null;
      return okJson(res, await saveDealerSettings(req.body || {}, actor), 'Saved');
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendDealerError(res, e);
  }
}
export default withSuperAdminAuth(handler);
