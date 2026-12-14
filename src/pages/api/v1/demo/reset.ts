/** POST /api/v1/demo/reset { pass } → removes everything added during demos and puts the sample data back. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { resetDemoGym } from '@/lib/demo/gyms';
import { gymFromPass, sendDemoError } from '@/lib/demo/http';
import { addHit, hitsIn } from '@/lib/http/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const gymId = await gymFromPass(req.body?.pass);
    const key = `demo:reset:${gymId}`;
    if (hitsIn(key, 60_000) >= 1) return res.status(429).json({ status: false, message: 'The demo was just reset. Try again in a minute.' });
    addHit(key);
    await resetDemoGym(gymId);
    return res.status(200).json({ status: true, message: 'Demo reset', data: { ok: true } });
  } catch (e) {
    return sendDemoError(res, e, 'Could not reset the demo. Please try again.');
  }
}
