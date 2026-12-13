import type { NextApiRequest, NextApiResponse } from 'next';
import { verifyAccessToken } from '@/lib/auth/jwt';
import { adminDB } from '@/lib/db/prisma';

export interface DealerAuthRequest extends NextApiRequest {
  dealer: { id: string; name: string; code: string };
}

type Handler = (req: DealerAuthRequest, res: NextApiResponse) => unknown | Promise<unknown>;

/** Dealer-app endpoints: a valid DEALER token and an ACTIVE partner account. */
export function withDealerAuth(handler: Handler) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    try {
      const auth = req.headers.authorization;
      const decoded = verifyAccessToken(auth?.startsWith('Bearer ') ? auth.substring(7) : null);
      if (!decoded) return res.status(401).json({ status: false, message: 'Please sign in again.' });
      if (decoded.role !== 'DEALER' || !decoded.id) return res.status(401).json({ status: false, message: 'Please sign in with your partner account.' });
      const d = await adminDB.dealer.findUnique({ where: { id: decoded.id }, select: { id: true, name: true, code: true, status: true } });
      if (!d || d.status !== 'ACTIVE') {
        return res.status(401).json({ status: false, code: 'DEALER_INACTIVE', message: 'Your partner account is paused. Please contact us.' });
      }
      const r = req as DealerAuthRequest;
      r.dealer = { id: d.id, name: d.name, code: d.code };
      return handler(r, res);
    } catch (error) {
      console.error('Dealer auth error:', error);
      return res.status(500).json({ status: false, message: 'Something went wrong. Please try again.' });
    }
  };
}
