/** POST /api/v1/superadmin/demo-gyms/:id { action: 'reset' } · DELETE /api/v1/superadmin/demo-gyms/:id */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@/lib/auth/withSuperAdminAuth';
import { DemoError, deleteDemoGym, resetDemoGym } from '@/lib/demo/gyms';
import { sendDemoError } from '@/lib/demo/http';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const id = String(req.query.id || '');
  const actor = (req as NextApiRequest & { user?: { id?: string } }).user?.id ?? null;
  try {
    if (req.method === 'POST') {
      if (req.body?.action !== 'reset') throw new DemoError('Unknown action.', 400);
      await resetDemoGym(id);
      return res.status(200).json({ status: true, message: 'Demo reset', data: { ok: true } });
    }
    if (req.method === 'DELETE') {
      await deleteDemoGym(id, actor);
      return res.status(200).json({ status: true, message: 'Demo gym deleted', data: { ok: true } });
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendDemoError(res, e);
  }
}
export default withSuperAdminAuth(handler);
