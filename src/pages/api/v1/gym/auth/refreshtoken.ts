/**
 * POST /api/v1/gym/auth/refreshtoken  { refreshToken }
 * New access + refresh tokens for gym staff (owner, front desk, trainer).
 * Re-checks the account, the gym link and the gym's status, so a removed or
 * deactivated person can't keep a session alive with an old refresh token.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { generateLoginToken, verifyRefreshToken } from '@helpers/index';
import type { RoleType } from '@/types/auth';

const GYM_TOKEN_ROLES: RoleType[] = ['GYM_ADMIN', 'FRONT_DESK', 'TRAINER'];

const jwtRoleFor = (role: string): RoleType => (role === 'TRAINER' ? 'TRAINER' : role === 'RECEPTIONIST' ? 'FRONT_DESK' : 'GYM_ADMIN');

const deny = (res: NextApiResponse, message = 'Session expired. Please log in again.') =>
  res.status(401).json({ status: false, message });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });

  const refreshToken = req.body?.refreshToken || req.body?.refreshtoken;
  if (!refreshToken) return res.status(400).json({ status: false, message: 'Refresh token is required' });

  try {
    let details;
    try {
      details = await verifyRefreshToken(String(refreshToken));
    } catch {
      return deny(res);
    }
    if (!GYM_TOKEN_ROLES.includes(details.role) || !details.id || !details.domain) return deny(res);

    const membership = await adminDB.gymUser.findFirst({
      where: { userId: details.id, gymId: details.domain, status: 'ACTIVE' },
      include: { user: true, gym: { select: { id: true, status: true } } },
    });
    if (!membership || membership.user.status !== 'ACTIVE') return deny(res, 'Your account is no longer active. Please contact your gym.');
    if (membership.gym.status === 'SUSPENDED' || membership.gym.status === 'INACTIVE') {
      return res.status(403).json({ status: false, message: 'This gym account is not active right now.' });
    }

    // Role comes from the database, so a role change takes effect on the next refresh
    const tokens = generateLoginToken({
      id: membership.user.id,
      email: membership.user.email,
      name: membership.user.name,
      domain: membership.gym.id,
      role: jwtRoleFor(membership.role),
      // a read-only demo session stays read-only
      ...((details as { demo?: boolean }).demo === true ? { demo: true } : {}),
    });

    return res.status(200).json({
      status: true,
      message: 'Token refreshed',
      data: { token: tokens.token, refreshtoken: tokens.refreshtoken, role: membership.role },
    });
  } catch (error) {
    LoggerInstance.error('Gym refreshToken error: %o', (error as Error)?.message || error);
    return res.status(500).json({ status: false, message: 'Could not refresh the session.' });
  }
}
