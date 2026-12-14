import type { NextApiResponse } from 'next';
import { adminDB } from '@/lib/db/prisma';
import { DealerError } from '@/lib/dealer/auth';
import { sendDealerError } from '@/lib/dealer/http';
import { DemoError, verifyDemoPass } from './gyms';

/** Known errors → their message; anything else → a plain message (details go to the log). */
export function sendDemoError(res: NextApiResponse, e: unknown, fallback = 'Something went wrong. Please try again.') {
  if (e instanceof DemoError) return res.status(e.status).json({ status: false, message: e.message, code: e.code ?? null });
  if (e instanceof DealerError) return sendDealerError(res, e, fallback);
  console.error('Demo API error:', e);
  return res.status(500).json({ status: false, message: fallback });
}

/** The demo gym a pass opens — only while the partner who opened it is still active. */
export async function gymFromPass(pass: unknown) {
  const p = verifyDemoPass(pass);
  if (p.dealerId) {
    const d = await adminDB.dealer.findUnique({ where: { id: p.dealerId }, select: { status: true } });
    if (d?.status !== 'ACTIVE') throw new DemoError('This demo has ended. Open it again from the partner app.', 401, 'DEMO_EXPIRED');
  }
  return p.gymId;
}
