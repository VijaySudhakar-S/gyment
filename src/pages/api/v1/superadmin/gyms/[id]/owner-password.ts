import type { NextApiRequest, NextApiResponse } from 'next';
import crypto from 'crypto';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { adminDB } from '@loaders/prisma';
import { hashPassword } from '@helpers/index';
import LoggerInstance from '@loaders/logger';

/** Letters + digits, at least 8 characters. */
function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return 'Use at least 8 characters.';
  if (pw.length > 72) return 'Use at most 72 characters.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Use both letters and numbers.';
  return null;
}

/** Readable generated password, e.g. Kp7mQx2vRt (no look-alike characters). */
function generatePassword() {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let pw = '';
  while (!(passwordProblem(pw) === null)) {
    pw = Array.from(crypto.randomBytes(10), (b) => alphabet[b % alphabet.length]).join('');
  }
  return pw;
}

/**
 * GET  → who the owner login is, and how many gyms share it
 * POST { mode: 'generate' } | { mode: 'set', password } → new password for the gym's owner login
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const gymId = String(req.query.id || '');
  try {
    const owner = await adminDB.gymUser.findFirst({
      where: { gymId, role: 'GYM_ADMIN' },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
      include: { user: { include: { gymMemberships: { where: { status: 'ACTIVE' }, include: { gym: { select: { name: true } } } } } } },
    });
    if (!owner) return res.status(404).json({ status: false, message: 'This gym has no owner login.' });
    const info = {
      userId: owner.user.id,
      name: owner.user.name,
      email: owner.user.email,
      status: owner.user.status,
      gyms: owner.user.gymMemberships.map((m) => m.gym.name),
    };

    if (req.method === 'GET') return res.status(200).json({ status: true, data: info });

    if (req.method === 'POST') {
      const mode = req.body?.mode === 'set' ? 'set' : 'generate';
      let password: string;
      if (mode === 'set') {
        password = typeof req.body?.password === 'string' ? req.body.password : '';
        const problem = passwordProblem(password);
        if (problem) return res.status(400).json({ status: false, message: problem, field: 'password' });
      } else {
        password = generatePassword();
      }

      await adminDB.$transaction([
        adminDB.user.update({ where: { id: owner.user.id }, data: { passwordHash: await hashPassword(password) } }),
        adminDB.auditLog.create({
          data: {
            type: 'UPDATE',
            action: 'Owner password reset',
            details: `${owner.user.email} (${mode === 'generate' ? 'generated' : 'set by admin'}) · shared by ${info.gyms.length} gym${info.gyms.length === 1 ? '' : 's'}`,
            entityType: 'User',
            entityId: owner.user.id,
            gymId,
            actorAdminId: (req as any).user?.id ?? null,
          },
        }),
      ]);

      return res.status(200).json({
        status: true,
        message: 'Password updated',
        // Only a generated password is sent back — it's shown once and never stored in plain text
        data: { ...info, password: mode === 'generate' ? password : null },
      });
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (error: any) {
    LoggerInstance.error('Owner password reset error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: 'Could not update the password' });
  }
}

export default withSuperAdminAuth(handler);
