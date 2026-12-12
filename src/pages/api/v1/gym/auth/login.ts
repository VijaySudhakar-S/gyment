import type { NextApiRequest, NextApiResponse } from 'next';
import { adminDB } from '@loaders/prisma';
import LoggerInstance from '@loaders/logger';
import bcrypt from 'bcryptjs';
import { generateLoginToken } from '@helpers/index';
import { RoleType } from '@interface/auth';
import { getBillingConfig } from '@/lib/billing/service';
import { isTrialPeriod } from '@/lib/billing/trial';
import { addHit, clearHits, clientIp, hitsIn, minutesLeft } from '@/lib/http/rateLimit';

// wrong-password guard: 8 per email and 20 per network in 15 minutes
const LOGIN_WINDOW = 15 * 60 * 1000;

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** Expired / unpaid: tell the gym how to pay instead of a dead end. */
async function expiredMessage(gymId: string) {
  const [cfg, last, periods] = await Promise.all([
    getBillingConfig(),
    adminDB.gymSubscription.findFirst({ where: { gymId, status: { not: 'CANCELLED' } }, orderBy: { renewalDate: 'desc' }, select: { renewalDate: true } }),
    adminDB.gymSubscription.findMany({ where: { gymId, status: { not: 'CANCELLED' } }, select: { status: true, waivedReason: true } }),
  ]);
  const day = last ? new Date(last.renewalDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';
  // never paid → it was a free trial: no payment wording, just "contact us"
  if (periods.length && periods.every(isTrialPeriod)) return `Your free trial ended${day ? ` on ${day}` : ''}. Contact us to continue — your members and data are safe.`;
  const when = last ? ` on ${new Date(last.renewalDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}` : '';
  const pay = cfg.upiId ? ` Pay via UPI to ${cfg.upiId}${cfg.payeeName ? ` (${cfg.payeeName})` : ''} and` : '';
  return `Your Gyment subscription expired${when}.${pay} contact support to restore access — your data is safe.`;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }

  try {
    const { email, password, gymId, expectedRole } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ status: false, message: 'Email and password are required' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const ip = clientIp(req);
    const emailKey = `login:gym:e:${cleanEmail}`;
    const ipKey = `login:gym:ip:${ip}`;
    if (hitsIn(emailKey, LOGIN_WINDOW) >= 8 || hitsIn(ipKey, LOGIN_WINDOW) >= 20) {
      const mins = Math.max(minutesLeft(emailKey, LOGIN_WINDOW), minutesLeft(ipKey, LOGIN_WINDOW));
      return res.status(429).json({ status: false, code: 'TOO_MANY_TRIES', message: `Too many wrong passwords. Please try again in ${mins} minute${mins === 1 ? '' : 's'}.` });
    }

    // Find user with all gym memberships
    const user = await adminDB.user.findUnique({
      where: { email: cleanEmail },
      include: {
        gymMemberships: {
          include: {
            gym: {
              include: {
                subscriptions: {
                  // Same rule as getGymEntitlements: current ACTIVE/TRIAL period, or PAST_DUE (grace)
                  where: {
                    OR: [
                      { status: { in: ['ACTIVE', 'TRIAL'] }, renewalDate: { gte: startOfToday() }, startDate: { lte: new Date() } },
                      { status: 'PAST_DUE' },
                    ],
                  },
                  include: { plan: true },
                  orderBy: { startDate: 'desc' },
                  take: 1,
                },
              },
            },
          },
          where: { status: 'ACTIVE' },
        },
      },
    });

    if (!user) {
      // Check if this is a super admin trying the wrong portal
      const superAdmin = await adminDB.superAdmin.findUnique({ where: { email: cleanEmail } });
      if (superAdmin) {
        return res.status(400).json({
          status: false,
          isSuperAdmin: true,
          message: 'This email is registered as a Super Administrator. Please use the Super Admin login portal.',
        });
      }
      addHit(emailKey);
      addHit(ipKey);
      return res.status(400).json({ status: false, message: 'Invalid email or password' });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        status: false,
        message: 'Your account is inactive. Please contact your gym administrator.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      addHit(emailKey);
      addHit(ipKey);
      return res.status(400).json({ status: false, message: 'Invalid email or password' });
    }
    clearHits(emailKey);

    const memberships = user.gymMemberships || [];

    if (memberships.length === 0) {
      return res.status(403).json({
        status: false,
        message: 'No active gym association found for this account.',
      });
    }

    // --- MULTI-GYM SELECTION FLOW ---
    // If gymId not provided and user has multiple gyms → return gym list for selection
    if (!gymId && memberships.length > 1) {
      const gymList = memberships.map((m) => {
        const activeSub = m.gym.subscriptions?.[0] ?? null;
        return {
          gymId: m.gym.id,
          gymName: m.gym.name,
          gymCode: m.gym.code,
          location: m.gym.location,
          gymStatus: m.gym.status,
          role: m.role,
          isPrimary: m.isPrimary,
          subscription: activeSub
            ? {
                planName: activeSub.plan?.name ?? '',
                status: activeSub.status,
                renewalDate: activeSub.renewalDate,
              }
            : null,
        };
      });

      return res.status(200).json({
        status: true,
        requiresGymSelection: true,
        message: 'Multiple gyms found. Please select a gym to continue.',
        data: {
          userId: user.id,
          userName: user.name,
          userEmail: user.email,
          gyms: gymList,
        },
      });
    }

    // --- SINGLE GYM or EXPLICIT GYM SELECTION ---
    let selectedMembership = memberships[0];

    if (gymId) {
      const match = memberships.find((m) => m.gymId === gymId);
      if (!match) {
        return res.status(403).json({
          status: false,
          message: 'You do not have access to this gym.',
        });
      }
      selectedMembership = match;
    } else if (expectedRole) {
      const roleMatch = memberships.find((m) => m.role === expectedRole);
      if (roleMatch) selectedMembership = roleMatch;
    } else {
      const primary = memberships.find((m) => m.isPrimary);
      if (primary) selectedMembership = primary;
    }

    // Validate gym status
    const gymStatus = selectedMembership.gym.status;
    if (gymStatus === 'SUSPENDED') {
      const expired = !selectedMembership.gym.subscriptions?.[0];
      return res.status(403).json({
        status: false,
        code: expired ? 'SUBSCRIPTION_EXPIRED' : 'GYM_SUSPENDED',
        message: expired ? await expiredMessage(selectedMembership.gym.id) : 'This gym account has been suspended. Please contact platform support.',
      });
    }
    if (gymStatus === 'INACTIVE') {
      return res.status(403).json({
        status: false,
        message: 'This gym account is currently inactive.',
      });
    }

    // Validate subscription
    const activeSub = selectedMembership.gym.subscriptions?.[0];
    if (!activeSub) {
      return res.status(403).json({
        status: false,
        code: 'SUBSCRIPTION_EXPIRED',
        message: await expiredMessage(selectedMembership.gym.id),
      });
    }

    // Update last login timestamp
    await adminDB.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    // Map role to JWT role type
    let jwtRole: RoleType = 'GYM_ADMIN';
    if (selectedMembership.role === 'TRAINER') jwtRole = 'TRAINER';
    else if (selectedMembership.role === 'RECEPTIONIST') jwtRole = 'FRONT_DESK';

    const tokens = generateLoginToken({
      id: user.id,
      email: user.email,
      name: user.name,
      domain: selectedMembership.gym.id,
      role: jwtRole,
    });

    return res.status(200).json({
      status: true,
      requiresGymSelection: false,
      message: 'Logged in successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: user.phone,
          role: selectedMembership.role,
          gymId: selectedMembership.gym.id,
          gymName: selectedMembership.gym.name,
          gymCode: selectedMembership.gym.code,
          status: user.status,
        },
        token: tokens.token,
        refreshtoken: tokens.refreshtoken,
      },
    });
  } catch (error) {
    LoggerInstance.error('Gym login error: %o', (error as Error)?.message || error);
    // never send internal error text to the login screen
    return res.status(500).json({ status: false, message: 'Login failed. Please try again.' });
  }
}
