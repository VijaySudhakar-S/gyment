/** POST /api/v1/superadmin/dealers/demo-gym → create the demo gym with sample data and set it as the demo */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { createDemoGym } from '@/lib/dealer/demo';
import { okJson, sendDealerError } from '@/lib/dealer/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const actor = (req as NextApiRequest & { user?: { id?: string } }).user?.id ?? null;
    return okJson(res, await createDemoGym(actor), 'Demo gym created', 201);
  } catch (e) {
    return sendDealerError(res, e, 'Could not create the demo gym.');
  }
}
export default withSuperAdminAuth(handler);
