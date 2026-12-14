import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import config from '@/lib/config';
import { adminDB, getDBConnection, TenantPrismaClient } from '@/lib/db/prisma';

export interface GymAuthRequest extends NextApiRequest {
  user?: {
    id: string;
    email: string;
    name: string;
    role: string;
    gymId: string;
    gymName: string;
    schemaName: string;
  };
  db?: TenantPrismaClient;
}

/** What a demo session may not change: passwords, staff logins and the gym's Gyment plan. */
const DEMO_LOCKED = [
  '/api/v1/gymadmin/settings/password',
  '/api/v1/gymadmin/settings/account',
  '/api/v1/gymadmin/settings/subscription',
  '/api/v1/gymadmin/billing',
  '/api/v1/gymadmin/subscription',
  '/api/v1/gymadmin/staff',
  '/api/v1/gymadmin/team',
  '/api/v1/gymadmin/unlock',
];

export function withGymAuth(handler: (req: GymAuthRequest, res: NextApiResponse) => unknown | Promise<unknown>) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;

      if (!token) {
        return res.status(401).json({ status: false, message: 'Unauthorized: No token provided' });
      }

      const publicKey = config.adminkeys?.public_key;
      if (!publicKey) {
        return res.status(500).json({ status: false, message: 'Server misconfiguration: missing public key' });
      }

      let decoded: any;
      try {
        decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'] });
      } catch (err: any) {
        return res.status(401).json({ status: false, message: 'Unauthorized: Invalid or expired token' });
      }
      // a refresh token must never be accepted as an access token
      if (decoded?.typ === 'refresh') {
        return res.status(401).json({ status: false, message: 'Unauthorized: Invalid or expired token' });
      }
      // super admin and member tokens are for other portals
      if (decoded?.role === 'SUPER_ADMIN' || decoded?.role === 'MEMBER' || decoded?.role === 'DEALER') {
        return res.status(403).json({ status: false, message: 'Forbidden: Please sign in with your gym staff account.' });
      }

      // demo gym (shown by partners): try everything, except logins, staff and Gyment billing
      if (decoded?.demo === true && req.method !== 'GET' && req.method !== 'HEAD' && DEMO_LOCKED.some((p) => (req.url || '').startsWith(p))) {
        return res.status(403).json({ status: false, code: 'DEMO_LOCKED', message: 'This can’t be changed in the demo.' });
      }

      // Check if user still exists and is active
      const user = await adminDB.user.findUnique({
        where: { id: decoded.id },
      });

      if (!user || user.status !== 'ACTIVE') {
        return res.status(401).json({ status: false, message: 'Unauthorized: User account not found or deactivated' });
      }

      // Verify the Gym membership
      const membership = await adminDB.gymUser.findFirst({
        where: {
          userId: user.id,
          gymId: decoded.domain,
          status: 'ACTIVE'
        },
        include: {
          gym: true
        }
      });

      if (!membership || membership.gym.status === 'SUSPENDED') {
        return res.status(403).json({ status: false, message: 'Forbidden: Gym access revoked or suspended' });
      }

      const gymAuthReq = req as GymAuthRequest;
      gymAuthReq.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: membership.role,
        gymId: membership.gym.id,
        gymName: membership.gym.name,
        schemaName: membership.gym.schemaName
      };
      
      gymAuthReq.db = getDBConnection(membership.gym.schemaName);

      return handler(gymAuthReq, res);
    } catch (error) {
      console.error('Gym Auth Wrapper Error:', error);
      return res.status(500).json({ status: false, message: 'Internal server error in auth verification' });
    }
  };
}

/**
 * Restrict a gym route to some roles (use inside withGymAuth).
 *   export default withGymAuth(withGymRole(['GYM_ADMIN'], handler));
 */
export function withGymRole(
  roles: string[],
  handler: (req: GymAuthRequest, res: NextApiResponse) => unknown | Promise<unknown>,
) {
  return (req: GymAuthRequest, res: NextApiResponse) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ status: false, code: 'FORBIDDEN_ROLE', message: 'Only the gym owner or a gym admin can do this.' });
    }
    return handler(req, res);
  };
}
