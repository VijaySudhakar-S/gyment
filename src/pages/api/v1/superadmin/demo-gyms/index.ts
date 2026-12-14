/** GET /api/v1/superadmin/demo-gyms → every partner's demo gym. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { listDemoGyms } from '@/lib/demo/gyms';
import { sendDemoError } from '@/lib/demo/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return res.status(200).json({ status: true, message: 'ok', data: await listDemoGyms() });
  } catch (e) {
    return sendDemoError(res, e);
  }
}
export default withSuperAdminAuth(handler);
