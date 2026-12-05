import type { NextApiResponse } from 'next';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';

/**
 * POST   /api/v1/gymadmin/members/:id/app-pin  → generates a new 6-digit PIN (returned once)
 * DELETE /api/v1/gymadmin/members/:id/app-pin  → revokes member-app access
 * Front desk and admins only.
 */
async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (!['POST', 'DELETE'].includes(req.method || '')) {
    res.setHeader('Allow', ['POST', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }
  if (!['GYM_ADMIN', 'RECEPTIONIST'].includes(req.user!.role)) {
    return res.status(403).json({ status: false, message: 'Only admins and front desk can manage app access.' });
  }

  try {
    const id = String(req.query.id);
    const db = req.db! as any; // appPin* columns: regenerate the tenant Prisma client for types
    const member = await db.member.findUnique({ where: { id }, select: { id: true, phone: true, firstName: true } });
    if (!member) return res.status(404).json({ status: false, message: 'Member not found' });

    if (req.method === 'DELETE') {
      await db.member.update({ where: { id }, data: { appPinHash: null, appPinFailedCount: 0, appPinLockedUntil: null } });
      return res.status(200).json({ status: true, message: 'App access revoked.' });
    }

    const pin = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    await db.member.update({
      where: { id },
      data: { appPinHash: await bcrypt.hash(pin, 10), appPinFailedCount: 0, appPinLockedUntil: null },
    });

    return res.status(200).json({
      status: true,
      message: 'App PIN generated. Share it with the member — it will not be shown again.',
      data: { pin, phone: member.phone },
    });
  } catch (error: any) {
    LoggerInstance.error('Member app PIN error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: 'Could not update app access.' });
  }
}

export default withGymAuth(withPlan({ feature: 'member_app' }, handler));
