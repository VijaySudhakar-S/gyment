/**
 * GET /api/v1/dealer/auth/code?c=GYM-RAVI24 → { name } of an active partner (sign-up page "Referred by…").
 * Rate limited, and only the first name is shown.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { adminDB } from '@/lib/db/prisma';
import { cleanCode, CODE_RE } from '@/lib/dealer/rules';
import { okJson, sendDealerError } from '@/lib/dealer/http';
import { addHit, clientIp, hitsIn } from '@/lib/http/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const key = `dealer:code:${clientIp(req)}`;
  if (hitsIn(key, 15 * 60 * 1000) >= 40) return res.status(429).json({ status: false, message: 'Too many tries. Please wait a few minutes.' });
  addHit(key);
  try {
    const code = cleanCode(req.query.c);
    if (!CODE_RE.test(code)) return res.status(404).json({ status: false, message: 'This partner code isn’t valid.' });
    const d = await adminDB.dealer.findUnique({ where: { code }, select: { name: true, status: true } });
    if (!d || d.status !== 'ACTIVE') return res.status(404).json({ status: false, message: 'This partner code isn’t valid.' });
    return okJson(res, { code, name: d.name.split(' ')[0] });
  } catch (e) {
    return sendDealerError(res, e);
  }
}
