/** POST /api/v1/demo/info { pass } → the demo gym's name, its four logins and the free-trial details. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { demoInfo } from '@/lib/demo/gyms';
import { passFor, sendDemoError } from '@/lib/demo/http';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const p = await passFor(req.body?.pass);
    return res.status(200).json({ status: true, message: 'ok', data: await demoInfo(p.gymId, p.scope) });
  } catch (e) {
    return sendDemoError(res, e);
  }
}
