import type { NextApiResponse } from 'next';
import { adminDB } from '@loaders/prisma';
import LoggerInstance from '@loaders/logger';
import { withSuperAdminAuth, SuperAdminAuthRequest } from '@helpers/withSuperAdminAuth';

async function handler(req: SuperAdminAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }

  try {
    const { email, phone } = req.query;
    if (!email && !phone) {
      return res.status(400).json({ status: false, message: 'email or phone is required' });
    }

    const orConditions: any[] = [];
    if (email) orConditions.push({ email: { equals: String(email).trim().toLowerCase(), mode: 'insensitive' } });
    if (phone) orConditions.push({ phone: String(phone).trim() });

    const existing = await adminDB.user.findFirst({
      where: { OR: orConditions },
      include: {
        gymMemberships: {
          include: { gym: { select: { id: true, name: true, code: true, location: true, status: true } } },
          where: { status: 'ACTIVE' },
        },
      },
    });

    if (!existing) {
      return res.status(200).json({
        status: true,
        exists: false,
        message: 'No existing account found.',
      });
    }

    return res.status(200).json({
      status: true,
      exists: true,
      matchedBy: email && existing.email.toLowerCase() === String(email).trim().toLowerCase() ? 'email' : 'phone',
      message: `An account already exists for ${existing.name}. The new gym will be linked to this account.`,
      account: {
        id: existing.id,
        name: existing.name,
        email: existing.email,
        phone: existing.phone,
        gymCount: existing.gymMemberships.length,
        gyms: existing.gymMemberships.map((m) => ({
          gymId: m.gym.id,
          gymName: m.gym.name,
          gymCode: m.gym.code,
          location: m.gym.location,
          status: m.gym.status,
          role: m.role,
        })),
      },
    });
  } catch (error: any) {
    LoggerInstance.error('Check account error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: error?.message || 'Check failed' });
  }
}

export default withSuperAdminAuth(handler);
