/**
 * GET  /api/v1/dealer/auth/apply  → program terms for the "Become a partner" page
 * POST /api/v1/dealer/auth/apply  { name, phone, email?, city, area?, about?, pin, confirmPin }
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { applyAsDealer } from '@/lib/dealer/auth';
import { getDealerSettings } from '@/lib/dealer/commission';
import { okJson, sendDealerError } from '@/lib/dealer/http';
import { addHit, clientIp, hitsIn } from '@/lib/http/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const s = await getDealerSettings();
      return okJson(res, { enabled: s.enabled, rate1: s.rate1, rate2: s.rate2, rate3: s.rate3, tier2Gyms: s.tier2Gyms, tier3Gyms: s.tier3Gyms, bonus: s.bonus, holdDays: s.holdDays, minPayout: s.minPayout, months: s.months });
    }
    if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
    const key = `dealer:apply:${clientIp(req)}`;
    if (hitsIn(key, 60 * 60 * 1000) >= 5) return res.status(429).json({ status: false, message: 'Too many applications from this network. Please try again later.' });
    addHit(key);
    return okJson(res, await applyAsDealer(req.body || {}), 'Application sent', 201);
  } catch (e) {
    return sendDealerError(res, e, 'Could not send your application. Please try again.');
  }
}
