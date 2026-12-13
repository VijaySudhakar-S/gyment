import type { NextApiResponse } from 'next';
import { DealerError } from './auth';

export const okJson = (res: NextApiResponse, data: unknown, message = 'ok', code = 200) => res.status(code).json({ status: true, message, data });

/** Known errors → their message; anything else → a plain message (details go to the log). */
export function sendDealerError(res: NextApiResponse, e: unknown, fallback = 'Something went wrong. Please try again.') {
  if (e instanceof DealerError) return res.status(e.http).json({ status: false, message: e.message, field: e.field, code: e.code });
  console.error('Dealer API error:', e);
  return res.status(500).json({ status: false, message: fallback });
}
