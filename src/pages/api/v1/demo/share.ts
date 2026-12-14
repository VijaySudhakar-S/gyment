/**
 * POST /api/v1/demo/share { pass } → a link the partner can send the gym owner: opens the same
 * demo on the owner's phone for 24 hours (no reset, no sharing on).
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import config from '@/lib/config';
import { DemoError, signDemoPass } from '@/lib/demo/gyms';
import { passFor, sendDemoError } from '@/lib/demo/http';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const p = await passFor(req.body?.pass);
    if (p.scope !== 'full') throw new DemoError('Only the partner can share the demo.', 403);
    const view = signDemoPass(p.gymId, p.dealerId, 'view');
    // the pass rides in the #hash, so it never reaches a server log
    const url = `${config.client.webHost.replace(/\/$/, '')}/demo/open#p=${view}`;
    return res.status(200).json({ status: true, message: 'ok', data: { url, hours: 24 } });
  } catch (e) {
    return sendDemoError(res, e);
  }
}
