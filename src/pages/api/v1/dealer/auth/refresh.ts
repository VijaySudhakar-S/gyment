/** POST /api/v1/dealer/auth/refresh { refreshToken } */
import type { NextApiRequest, NextApiResponse } from 'next';
import { refreshDealer } from '@/lib/dealer/auth';
import { okJson, sendDealerError } from '@/lib/dealer/http';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    return okJson(res, await refreshDealer(req.body?.refreshToken));
  } catch (e) {
    return sendDealerError(res, e);
  }
}
