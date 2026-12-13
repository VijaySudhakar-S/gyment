/**
 * POST /api/v1/superadmin/maintenance/member-directory — rebuild the member-app directory
 * (mobile → gyms) from every gym. Run once after deploying the member app; safe to repeat.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { backfillDirectory } from '@/lib/member-app/directory';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const r = await backfillDirectory();
  return res.status(200).json({ status: true, message: `Linked ${r.linked} members across ${r.gyms} gyms.`, data: r });
}

export default withSuperAdminAuth(handler);
