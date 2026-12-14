import type { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import config from '@/lib/config';
import { adminDB, getDBConnection, TenantPrismaClient } from '@/lib/db/prisma';
import type { FeatureKey } from '@/constants/planFeatures';
import { FEATURE_LABELS } from '@/data/plans';
import { getGymEntitlements, GymEntitlements } from './entitlements';

export interface MemberAuthRequest extends NextApiRequest {
  /** demo: a partner's demo gym (the demo member can check in without scanning) */
  member: { id: string; gymId: string; gymName: string; schemaName: string; demo: boolean };
  db: TenantPrismaClient;
  entitlements: GymEntitlements;
}

type Handler = (req: MemberAuthRequest, res: NextApiResponse) => unknown | Promise<unknown>;

/**
 * Member-app endpoints: valid MEMBER token, active gym, and a plan that includes
 * the Member app (plus `feature` when given).
 */
export function withMemberAuth(handler: Handler, options: { feature?: FeatureKey | FeatureKey[] } = {}) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    try {
      const auth = req.headers.authorization;
      const token = auth?.startsWith('Bearer ') ? auth.substring(7) : null;
      if (!token) return res.status(401).json({ status: false, message: 'Please sign in again.' });

      const publicKey = config.adminkeys?.public_key;
      if (!publicKey) return res.status(500).json({ status: false, message: 'Server configuration error' });

      let decoded: any;
      try {
        decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'] });
      } catch {
        return res.status(401).json({ status: false, message: 'Session expired. Please sign in again.' });
      }
      // a refresh token must never be accepted as an access token
      if (decoded?.typ === 'refresh') {
        return res.status(401).json({ status: false, message: 'Session expired. Please sign in again.' });
      }
      if (decoded?.role !== 'MEMBER' || !decoded.id || !decoded.domain) {
        return res.status(401).json({ status: false, message: 'Please sign in with your member account.' });
      }
      // demo member: the PIN and gym switching stay as they are
      if (decoded.demo === true && req.method !== 'GET' && /\/api\/v1\/member\/me\/(pin|switch)/.test(req.url || '')) {
        return res.status(403).json({ status: false, code: 'DEMO_LOCKED', message: 'This can’t be changed in the demo.' });
      }

      const gym = await adminDB.gym.findUnique({
        where: { id: decoded.domain },
        select: { id: true, name: true, schemaName: true, status: true },
      });
      if (!gym || gym.status === 'SUSPENDED' || gym.status === 'INACTIVE') {
        return res.status(403).json({ status: false, message: 'Your gym is not available right now. Please contact the front desk.' });
      }

      // the gym can turn app access off for a member at any time
      const link = await adminDB.memberDirectory.findUnique({ where: { gymId_memberId: { gymId: gym.id, memberId: decoded.id } }, select: { appAccess: true } });
      if (link && !link.appAccess) {
        return res.status(401).json({ status: false, code: 'APP_ACCESS_OFF', message: 'Your gym turned off app access. Please contact the front desk.' });
      }

      const ent = await getGymEntitlements(gym.id);
      if (!ent?.enabledFeatures.member_app) {
        return res.status(403).json({ status: false, code: 'FEATURE_NOT_IN_PLAN', message: 'The member app is not enabled for your gym.' });
      }
      // every listed feature must be on (e.g. the leaderboard also needs streaks)
      const missing = (Array.isArray(options.feature) ? options.feature : options.feature ? [options.feature] : []).find((k) => !ent.enabledFeatures[k]);
      if (missing) {
        return res.status(403).json({
          status: false,
          code: 'FEATURE_NOT_IN_PLAN',
          message: `${FEATURE_LABELS[missing] || 'This feature'} is not enabled for your gym.`,
        });
      }

      const r = req as MemberAuthRequest;
      r.member = { id: decoded.id, gymId: gym.id, gymName: gym.name, schemaName: gym.schemaName, demo: decoded.demo === true };
      r.db = getDBConnection(gym.schemaName);
      r.entitlements = ent;
      return handler(r, res);
    } catch (error: any) {
      console.error('Member auth error:', error?.message || error);
      return res.status(500).json({ status: false, message: 'Something went wrong. Please try again.' });
    }
  };
}
