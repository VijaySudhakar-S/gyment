import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { USER_MANAGEMENT } from '@responseMessages/superadmin';
import { HttpError, BadRequestError, ConflictError, NotFoundError } from '@errors/index';
import { GymRole, UserStatus } from '@adminDB/index';
import { hashPassword } from '@helpers/index';
import crypto from 'crypto';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { assertCanBeTrainer, ensureTrainerProfile } from '@/lib/gymadmin/team/trainerSync';
import { UserResponseDTO } from '@interface/user';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET':
      return handleGetAll(req, res);
    case 'POST':
      return handleCreate(req, res);
    default:
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      });
  }
}

const GYM_ROLES = ['GYM_ADMIN', 'RECEPTIONIST', 'TRAINER'] as const;
const STATUSES = Object.values(UserStatus) as string[];
const MAX_WINDOW = 5000; // deepest row reachable in the mixed "All" view

/**
 * GET /api/v1/superadmin/users
 *
 * Server-side search, filtering and pagination. A "row" is:
 *   - a Super Admin, or
 *   - one gym membership of a gym user (a user in 2 gyms = 2 rows), or
 *   - a gym user with no gym ("UNASSIGNED"), shown only in the "All" view.
 *
 * Query: page, limit (≤100), search, role (SUPER_ADMIN | GYM_ADMIN | RECEPTIONIST |
 * TRAINER | ''), gymId, status. Response includes per-role counts for the tabs,
 * computed with the same search/status/gym filters.
 */
async function handleGetAll(req: NextApiRequest, res: NextApiResponse) {
  try {
    const q = req.query;
    const page = Math.max(1, parseInt(String(q.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(q.limit ?? '10'), 10) || 10));
    const search = typeof q.search === 'string' ? q.search.trim().slice(0, 100) : '';
    const role = typeof q.role === 'string' ? q.role : '';
    const gymId = typeof q.gymId === 'string' && q.gymId ? q.gymId : '';
    const status = typeof q.status === 'string' && STATUSES.includes(q.status) ? (q.status as UserStatus) : undefined;

    if (role && role !== 'SUPER_ADMIN' && !(GYM_ROLES as readonly string[]).includes(role)) {
      throw new BadRequestError('Invalid role filter');
    }
    const skip = (page - 1) * limit;
    if (skip + limit > MAX_WINDOW) {
      throw new BadRequestError('Page is too deep — narrow the search or filters');
    }

    const contains = (v: string) => ({ contains: v, mode: 'insensitive' as const });

    // ---- where clauses (shared by rows + counts) ----
    // Super admins never belong to a gym, so a gym filter excludes them.
    const saWhere: any = {
      ...(status ? { isActive: status === UserStatus.ACTIVE } : {}),
      ...(search ? { OR: [{ name: contains(search) }, { email: contains(search) }, { mobile: contains(search) }] } : {}),
    };
    const userMatch: any = {
      ...(status ? { status } : {}),
      ...(search ? { OR: [{ name: contains(search) }, { email: contains(search) }, { phone: contains(search) }] } : {}),
    };
    const membershipWhere = (r?: string): any => ({
      ...(r ? { role: r } : {}),
      ...(gymId ? { gymId } : {}),
      user: userMatch,
    });
    const unassignedWhere: any = { ...userMatch, gymMemberships: { none: {} } };

    const includeSA = !gymId;
    const includeUnassigned = !gymId && !role;

    // ---- counts for the tabs (3 cheap queries, run in parallel) ----
    const [saCount, roleGroups, unassignedCount] = await Promise.all([
      includeSA ? adminDB.superAdmin.count({ where: saWhere }) : Promise.resolve(0),
      adminDB.gymUser.groupBy({ by: ['role'], where: membershipWhere(), _count: { _all: true } }),
      // Tab counts don't depend on the active tab, only on search/status/gym
      gymId ? Promise.resolve(0) : adminDB.user.count({ where: unassignedWhere }),
    ]);
    const counts: Record<string, number> = { SUPER_ADMIN: saCount, GYM_ADMIN: 0, RECEPTIONIST: 0, TRAINER: 0, UNASSIGNED: unassignedCount };
    roleGroups.forEach((g) => (counts[g.role] = g._count._all));
    counts.ALL = saCount + counts.GYM_ADMIN + counts.RECEPTIONIST + counts.TRAINER + unassignedCount;

    // ---- row fetchers (select only what the table shows) ----
    const saSelect = { id: true, name: true, email: true, mobile: true, isActive: true, lastLogin: true, createdAt: true, updatedAt: true };
    const userSelect = { id: true, name: true, email: true, phone: true, status: true, lastLogin: true, createdAt: true, updatedAt: true };

    const fromSA = (sa: any): UserResponseDTO => ({
      id: sa.id, name: sa.name, email: sa.email, phone: sa.mobile,
      userType: 'SUPER_ADMIN', role: 'SUPER_ADMIN', gymId: null, gymName: null,
      status: sa.isActive ? UserStatus.ACTIVE : UserStatus.INACTIVE,
      lastLogin: sa.lastLogin, createdAt: sa.createdAt, updatedAt: sa.updatedAt,
    });
    const fromMembership = (m: any): UserResponseDTO => ({
      id: m.user.id, name: m.user.name, email: m.user.email, phone: m.user.phone,
      userType: 'GYM_USER', role: m.role, gymId: m.gymId, gymName: m.gym.name,
      status: m.user.status, lastLogin: m.user.lastLogin,
      // Row date = when they joined this gym
      createdAt: m.createdAt, updatedAt: m.user.updatedAt,
    });
    const fromUnassigned = (u: any): UserResponseDTO => ({
      id: u.id, name: u.name, email: u.email, phone: u.phone,
      userType: 'GYM_USER', role: 'UNASSIGNED', gymId: null, gymName: null,
      status: u.status, lastLogin: u.lastLogin, createdAt: u.createdAt, updatedAt: u.updatedAt,
    });

    const memberships = (take: number, skipRows: number, r?: string) =>
      adminDB.gymUser.findMany({
        where: membershipWhere(r),
        select: { role: true, gymId: true, createdAt: true, gym: { select: { name: true } }, user: { select: userSelect } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: skipRows,
        take,
      });

    let rows: UserResponseDTO[];
    let total: number;

    if (role === 'SUPER_ADMIN') {
      total = saCount;
      rows = includeSA
        ? (await adminDB.superAdmin.findMany({ where: saWhere, select: saSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip, take: limit })).map(fromSA)
        : [];
    } else if (role) {
      total = counts[role];
      rows = (await memberships(limit, skip, role)).map(fromMembership);
    } else {
      // "All": merge three date-ordered sources. Each source only needs its
      // first (skip + limit) rows for the merged page to be exact.
      total = counts.ALL;
      const window = skip + limit;
      const [sas, ms, us] = await Promise.all([
        includeSA ? adminDB.superAdmin.findMany({ where: saWhere, select: saSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: window }) : Promise.resolve([]),
        memberships(window, 0),
        includeUnassigned ? adminDB.user.findMany({ where: unassignedWhere, select: userSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: window }) : Promise.resolve([]),
      ]);
      rows = [...sas.map(fromSA), ...ms.map(fromMembership), ...us.map(fromUnassigned)]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(skip, skip + limit);
    }

    return res.status(200).json({
      status: true,
      message: USER_MANAGEMENT.SUCCESS.LISTED,
      data: rows,
      counts,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin getAll users error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);
    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to fetch users',
    });
  }
}

async function handleCreate(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { userType, name, email, phone, gymId, role, password } = req.body || {};

    if (!userType || (userType !== 'SUPER_ADMIN' && userType !== 'GYM_USER')) {
      return res.status(400).json({
        status: false,
        message: 'User type must be either SUPER_ADMIN or GYM_USER',
      });
    }

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ status: false, message: 'Full name is required' });
    }

    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ status: false, message: 'Email address is required' });
    }

    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({ status: false, message: 'Phone number is required' });
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      throw new BadRequestError('Invalid email address format');
    }

    // Never fall back to a shared default password: generate a unique one and
    // return it once so the Super Admin can hand it over.
    const providedPassword = password && typeof password === 'string' && password.trim() ? password.trim() : '';
    const rawPassword = providedPassword || crypto.randomBytes(8).toString('hex');
    const passwordHash = await hashPassword(rawPassword);
    let linkedExistingAccount = false;

    let data: UserResponseDTO;

    if (userType === 'SUPER_ADMIN') {
      const existing = await adminDB.superAdmin.findFirst({
        where: {
          OR: [
            { email: { equals: trimmedEmail, mode: 'insensitive' } },
            { mobile: trimmedPhone },
          ],
        },
      });

      if (existing) {
        if (existing.email.toLowerCase() === trimmedEmail) {
          throw new ConflictError(USER_MANAGEMENT.ERROR.EMAIL_EXISTS);
        }
        throw new ConflictError(USER_MANAGEMENT.ERROR.PHONE_EXISTS);
      }

      const createdSA = await adminDB.superAdmin.create({
        data: {
          name: trimmedName,
          email: trimmedEmail,
          mobile: trimmedPhone,
          passwordHash,
          isActive: true,
        },
      });

      data = {
        id: createdSA.id,
        name: createdSA.name,
        email: createdSA.email,
        phone: createdSA.mobile,
        userType: 'SUPER_ADMIN',
        role: 'SUPER_ADMIN',
        gymId: null,
        gymName: 'Platform SuperAdmin',
        status: UserStatus.ACTIVE,
        lastLogin: createdSA.lastLogin,
        createdAt: createdSA.createdAt,
        updatedAt: createdSA.updatedAt,
      };
    } else {
      if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
        return res.status(400).json({ status: false, message: 'Gym selection is required for Gym Users' });
      }
      if (!role || typeof role !== 'string' || !['GYM_ADMIN', 'RECEPTIONIST', 'TRAINER'].includes(role)) {
        return res.status(400).json({ status: false, message: 'Valid Gym Role (GYM_ADMIN, RECEPTIONIST, or TRAINER) is required' });
      }

      const gym = await adminDB.gym.findUnique({
        where: { id: gymId.trim() },
      });

      if (!gym) {
        throw new NotFoundError('Selected gym was not found');
      }

      let user = await adminDB.user.findFirst({
        where: {
          OR: [
            { email: { equals: trimmedEmail, mode: 'insensitive' } },
            { phone: trimmedPhone },
          ],
        },
      });

      if (!user) {
        user = await adminDB.user.create({
          data: {
            name: trimmedName,
            email: trimmedEmail,
            phone: trimmedPhone,
            passwordHash,
            status: UserStatus.ACTIVE,
          },
        });
      } else {
        if (user.email.toLowerCase() !== trimmedEmail || user.phone !== trimmedPhone) {
          throw new ConflictError('A user with either this email or phone already exists but the provided details do not match');
        }

        const existingMapping = await adminDB.gymUser.findUnique({
          where: {
            gymId_userId: {
              gymId: gym.id,
              userId: user.id,
            },
          },
        });

        if (existingMapping) {
          throw new ConflictError('User is already registered with this gym');
        }
        // Existing login is reused — their current password stays unchanged
        linkedExistingAccount = true;
      }

      // A trainer login also needs a trainer profile inside the gym (Trainers page, workouts, trainer app)
      if (role === GymRole.TRAINER) await assertCanBeTrainer(gym.schemaName, user);

      const gymUser = await adminDB.gymUser.create({
        data: {
          gymId: gym.id,
          userId: user.id,
          role: role as GymRole,
          status: UserStatus.ACTIVE,
          isPrimary: role === GymRole.GYM_ADMIN,
        },
      });

      if (role === GymRole.TRAINER) {
        try {
          await ensureTrainerProfile(gym.schemaName, user);
        } catch (e) {
          // undo, so nothing is left half-made
          await adminDB.gymUser.delete({ where: { id: gymUser.id } }).catch(() => undefined);
          if (!linkedExistingAccount) await adminDB.user.delete({ where: { id: user.id } }).catch(() => undefined);
          throw e;
        }
      }

      data = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        userType: 'GYM_USER',
        role: gymUser.role,
        gymId: gym.id,
        gymName: gym.name,
        status: user.status,
        lastLogin: user.lastLogin,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      };
    }

    return res.status(201).json({
      status: true,
      message: USER_MANAGEMENT.SUCCESS.CREATED,
      data: {
        ...data,
        // Only returned when the server generated it and a new login was created
        generatedPassword: !providedPassword && !linkedExistingAccount ? rawPassword : null,
        linkedToExistingAccount: linkedExistingAccount,
      },
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin create user error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to create user account',
    });
  }
}

export default withSuperAdminAuth(handler);
