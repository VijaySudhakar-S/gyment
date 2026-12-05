import type { NextApiRequest, NextApiResponse } from 'next';
import { adminDB, getDBConnection } from '@/lib/db/prisma';
import LoggerInstance from '@loaders/logger';
import { generateLoginToken } from '@/lib/auth/jwt';
import bcrypt from 'bcryptjs';
import { getGymEntitlements } from '@/lib/auth/entitlements';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }

  try {
    const { phone } = req.body || {};

    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({
        status: false,
        message: 'Please provide a valid registered phone number',
      });
    }

    const cleanPhone = phone.trim().replace(/\s+/g, '');

    // 1. Find all active gyms to locate the member across schemas
    const gyms = await adminDB.gym.findMany({
      where: { status: 'ACTIVE' },
    });

    let foundMember: any = null;
    let foundGym: any = null;

    for (const gym of gyms) {
      try {
        const tenantDb = getDBConnection(gym.schemaName);
        const member = await tenantDb.member.findFirst({
          where: {
            OR: [
              { phone: cleanPhone },
              { phone: { endsWith: cleanPhone.slice(-10) } },
              { memberCode: cleanPhone },
            ],
          },
          include: {
            subscriptions: {
              where: { status: 'ACTIVE' },
              orderBy: { endDate: 'desc' },
              take: 1,
              include: { plan: true },
            },
          },
        });

        if (member) {
          foundMember = member;
          foundGym = gym;
          break;
        }
      } catch (err) {
        // Skip inaccessible schema
        continue;
      }
    }

    if (!foundMember || !foundGym) {
      return res.status(401).json({ status: false, message: 'Incorrect phone number or PIN.' });
    }

    // ---- PIN check (phone alone is not proof of identity) ----
    const { pin } = req.body || {};
    const tenant = getDBConnection(foundGym.schemaName);
    const generic = 'Incorrect phone number or PIN.';

    if (!foundMember.appPinHash) {
      return res.status(403).json({
        status: false,
        message: 'App access is not set up for you yet. Ask your gym front desk for your app PIN.',
      });
    }
    if (foundMember.appPinLockedUntil && new Date(foundMember.appPinLockedUntil) > new Date()) {
      return res.status(429).json({ status: false, message: 'Too many attempts. Please try again in 15 minutes.' });
    }
    const pinOk = typeof pin === 'string' && /^\d{6}$/.test(pin) && (await bcrypt.compare(pin, foundMember.appPinHash));
    if (!pinOk) {
      const fails = (foundMember.appPinFailedCount || 0) + 1;
      await tenant.member.update({
        where: { id: foundMember.id },
        data: fails >= 5
          ? { appPinFailedCount: 0, appPinLockedUntil: new Date(Date.now() + 15 * 60 * 1000) }
          : { appPinFailedCount: fails },
      } as any);
      return res.status(401).json({ status: false, message: generic });
    }
    if (foundMember.appPinFailedCount || foundMember.appPinLockedUntil) {
      await tenant.member.update({ where: { id: foundMember.id }, data: { appPinFailedCount: 0, appPinLockedUntil: null } } as any);
    }

    const ent = await getGymEntitlements(foundGym.id);
    if (!ent?.enabledFeatures.member_app) {
      return res.status(403).json({ status: false, message: 'The member app is not enabled for your gym.' });
    }

    const activeSub = foundMember.subscriptions[0];
    const now = new Date();
    const expiryDate = activeSub?.endDate ? new Date(activeSub.endDate) : null;
    const daysRemaining = expiryDate
      ? Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : 0;

    // Issue JWT token
    const fullName = `${foundMember.firstName} ${foundMember.lastName}`.trim();
    const tokens = generateLoginToken({
      id: foundMember.id,
      email: foundMember.email || `${foundMember.memberCode}@gyment.internal`,
      name: fullName,
      domain: foundGym.id,
      role: 'MEMBER',
    });

    const memberPayload = {
      id: foundMember.id,
      memberCode: foundMember.memberCode,
      firstName: foundMember.firstName,
      lastName: foundMember.lastName,
      name: fullName,
      phone: foundMember.phone,
      email: foundMember.email || null,
      avatar: foundMember.avatar || null,
      status: foundMember.status,
      gymId: foundGym.id,
      gymName: foundGym.name,
      planName: activeSub?.plan?.name || 'Standard Pass',
      planExpiry: expiryDate
        ? expiryDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        : 'No Active Plan',
      daysRemaining,
      balanceAmount: Number(activeSub?.balanceAmount || 0),
    };

    return res.status(200).json({
      status: true,
      message: `Welcome back, ${foundMember.firstName}!`,
      data: {
        member: memberPayload,
        token: tokens.token,
      },
    });
  } catch (error: any) {
    LoggerInstance.error('Member login error: %o', error?.message || error);
    return res.status(500).json({
      status: false,
      message: error?.message || 'Login failed. Please try again.',
    });
  }
}
