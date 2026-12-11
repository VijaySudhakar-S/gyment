import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import config from '@config/index';
import crypto from 'crypto';

/**
 * POST { email } — starts a super admin password reset.
 * The reset token is NEVER returned in the response: it must reach the admin by email.
 * The reply is the same whether or not the email exists, so this can't be used to find accounts.
 * Until an email sender is wired up, the reset link is written to the server log in development only.
 */
const GENERIC = 'If this email belongs to a Super Admin, a password reset link has been sent.';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }

  try {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({ status: false, message: 'Email is required' });
    }

    const trimmedEmail = String(email).trim().toLowerCase();
    const admin = await adminDB.superAdmin.findUnique({ where: { email: trimmedEmail } });

    if (admin && admin.isActive) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins expiry

      // One live link at a time
      await adminDB.superAdminPasswordResetToken.updateMany({
        where: { superAdminId: admin.id, used: false },
        data: { used: true },
      });
      await adminDB.superAdminPasswordResetToken.create({
        data: { superAdminId: admin.id, tokenHash, expiresAt },
      });

      const link = `${config.client.webHost}/super-admin/reset-password?token=${rawToken}`;
      // TODO: send `link` by email (no mail provider is configured yet).
      if (config.environment !== 'production') {
        LoggerInstance.info('[dev only] SuperAdmin password reset link: %s', link);
      }
    }

    return res.status(200).json({ status: true, message: GENERIC });
  } catch (error) {
    LoggerInstance.error('SuperAdmin forgotPassword error: %o', (error as Error)?.message || error);
    return res.status(500).json({ status: false, message: 'Could not start the password reset. Please try again.' });
  }
}
