/** POST /api/v1/demo/switch { pass, role } → sign in as the demo gym's owner / front desk / trainer / member. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { DemoError, demoRoleSession } from '@/lib/demo/gyms';
import { passFor, sendDemoError } from '@/lib/demo/http';
import { addHit, clientIp, hitsIn } from '@/lib/http/rateLimit';
import { DEMO_ROLES, type DemoRole } from '@/types/demo';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const key = `demo:switch:${clientIp(req)}`;
  if (hitsIn(key, 60_000) >= 30) return res.status(429).json({ status: false, message: 'Please wait a moment and try again.' });
  addHit(key);
  try {
    const p = await passFor(req.body?.pass);
    const role = req.body?.role as DemoRole;
    if (!DEMO_ROLES.includes(role)) throw new DemoError('Pick a login to open.', 400);
    return res.status(200).json({ status: true, message: 'ok', data: await demoRoleSession(p.gymId, role) });
  } catch (e) {
    return sendDemoError(res, e, 'Could not switch. Please try again.');
  }
}
