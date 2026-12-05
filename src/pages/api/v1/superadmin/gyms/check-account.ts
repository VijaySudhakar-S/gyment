import type { NextApiResponse } from 'next';
import { adminDB } from '@loaders/prisma';
import LoggerInstance from '@loaders/logger';
import { withSuperAdminAuth, SuperAdminAuthRequest } from '@helpers/withSuperAdminAuth';
import { normalizePhone, phoneVariants } from '@/lib/gyms/validate';

/**
 * Live check while typing the owner's email/phone in "Add gym".
 *  - email matches an account → the gym will be LINKED to it (multi-gym owner)
 *  - phone matches a different account → CONFLICT (creation would be refused)
 */
async function handler(req: SuperAdminAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });

  try {
    const email = String(req.query.email ?? '').trim().toLowerCase();
    const phone = normalizePhone(req.query.phone);
    if (!email && !phone) return res.status(400).json({ status: false, message: 'email or phone is required' });

    const include = {
      gymMemberships: {
        where: { status: 'ACTIVE' as const },
        include: { gym: { select: { id: true, name: true, code: true, location: true, status: true } } },
      },
    };
    const [byEmail, byPhone] = await Promise.all([
      email ? adminDB.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, include }) : null,
      phone ? adminDB.user.findFirst({ where: { phone: { in: phoneVariants(phone) } }, select: { id: true, email: true, name: true } }) : null,
    ]);

    const conflict = byPhone && (!byEmail || byPhone.id !== byEmail.id) ? { email: byPhone.email, name: byPhone.name } : null;
    const account = byEmail
      ? {
          id: byEmail.id,
          name: byEmail.name,
          email: byEmail.email,
          phone: byEmail.phone,
          status: byEmail.status,
          gymCount: byEmail.gymMemberships.length,
          gyms: byEmail.gymMemberships.map((m) => ({ gymId: m.gym.id, gymName: m.gym.name, gymCode: m.gym.code, location: m.gym.location, status: m.gym.status, role: m.role })),
        }
      : null;

    return res.status(200).json({
      status: true,
      message: conflict ? 'Phone number belongs to another account' : account ? 'Existing account found' : 'New account',
      data: {
        exists: !!account,
        canLink: !!account && account.status === 'ACTIVE' && !conflict,
        account,
        conflict,
      },
    });
  } catch (error: unknown) {
    LoggerInstance.error('Check account error: %o', (error as Error)?.message || error);
    return res.status(500).json({ status: false, message: 'Check failed' });
  }
}

export default withSuperAdminAuth(handler);
