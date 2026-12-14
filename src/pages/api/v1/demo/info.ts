/** POST /api/v1/demo/info { pass } → the demo gym's name and who its four logins are. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { demoInfo } from '@/lib/demo/gyms';
import { gymFromPass, sendDemoError } from '@/lib/demo/http';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const gymId = await gymFromPass(req.body?.pass);
    return res.status(200).json({ status: true, message: 'ok', data: await demoInfo(gymId) });
  } catch (e) {
    return sendDemoError(res, e);
  }
}
