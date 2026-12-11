import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { USER_MANAGEMENT } from '@responseMessages/superadmin';
import { HttpError, NotFoundError, ConflictError, BadRequestError } from '@errors/index';
import { UserStatus, GymRole } from '@adminDB/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { UserResponseDTO } from '@interface/user';
import { assertCanBeTrainer, ensureTrainerProfile, removeTrainerProfile, syncTrainerProfile } from '@/lib/gymadmin/team/trainerSync';

const schemaOf = async (gymId: string) =>
  (await adminDB.gym.findUnique({ where: { id: gymId }, select: { schemaName: true } }))?.schemaName ?? null;

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({
      status: false,
      message: 'User ID is required in URL parameter',
    });
  }

  switch (req.method) {
    case 'GET':
      return handleGetById(id, res);
    case 'PUT':
      return handleUpdate(id, req, res);
    case 'PATCH':
      return handleToggleStatus(id, req, res);
    case 'DELETE':
      return handleDelete(id, req, res);
    default:
      res.setHeader('Allow', ['GET', 'PUT', 'PATCH', 'DELETE']);
      return res.status(405).json({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      });
  }
}

const GYM_ROLES: string[] = ['GYM_ADMIN', 'RECEPTIONIST', 'TRAINER'];
const STATUSES = Object.values(UserStatus) as string[];

/** Throws if removing/demoting this membership would leave its gym without an admin. */
async function assertNotLastGymAdmin(tx: any, membership: { id: string; gymId: string; role: string }) {
  if (membership.role !== 'GYM_ADMIN') return;
  const others = await tx.gymUser.count({
    where: { gymId: membership.gymId, role: 'GYM_ADMIN', id: { not: membership.id } },
  });
  if (others === 0) {
    throw new ConflictError('This is the only Gym Admin of this gym. Assign another Gym Admin first.');
  }
}

/** Maps Prisma unique-constraint errors to a readable 409. */
function mapPrismaConflict(error: any): any {
  if (error?.code === 'P2002') {
    const target = String(error?.meta?.target || '');
    if (target.includes('email')) return new ConflictError(USER_MANAGEMENT.ERROR.EMAIL_EXISTS);
    if (target.includes('phone') || target.includes('mobile')) return new ConflictError(USER_MANAGEMENT.ERROR.PHONE_EXISTS);
    if (target.includes('gymId')) return new ConflictError('This user is already a member of the selected gym');
    return new ConflictError('A record with these details already exists');
  }
  return error;
}

async function handleGetById(id: string, res: NextApiResponse) {
  try {
    const sa = await adminDB.superAdmin.findUnique({ where: { id } });
    if (sa) {
      const data: UserResponseDTO = {
        id: sa.id,
        name: sa.name,
        email: sa.email,
        phone: sa.mobile,
        userType: 'SUPER_ADMIN',
        role: 'SUPER_ADMIN',
        gymId: null,
        gymName: 'Platform SuperAdmin',
        status: sa.isActive ? UserStatus.ACTIVE : UserStatus.INACTIVE,
        lastLogin: sa.lastLogin,
        createdAt: sa.createdAt,
        updatedAt: sa.updatedAt,
      };
      return res.status(200).json({
        status: true,
        message: USER_MANAGEMENT.SUCCESS.FETCHED,
        data,
      });
    }

    const user = await adminDB.user.findUnique({
      where: { id },
      include: {
        gymMemberships: {
          include: { gym: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundError(USER_MANAGEMENT.ERROR.NOT_FOUND);
    }

    const primaryGm = user.gymMemberships.find((m) => m.isPrimary) || user.gymMemberships[0];

    const data: UserResponseDTO = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      userType: 'GYM_USER',
      role: primaryGm?.role || '',
      gymId: primaryGm?.gymId || null,
      gymName: primaryGm?.gym?.name || '',
      status: user.status,
      lastLogin: user.lastLogin,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    return res.status(200).json({
      status: true,
      message: USER_MANAGEMENT.SUCCESS.FETCHED,
      data,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin get user by ID error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || USER_MANAGEMENT.ERROR.NOT_FOUND,
    });
  }
}

async function handleUpdate(id: string, req: NextApiRequest, res: NextApiResponse) {
  try {
    const { userType, name, email, phone, status, role, gymId } = req.body || {};
    const type = userType === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'GYM_USER';

    let data: UserResponseDTO;

    if (type === 'SUPER_ADMIN') {
      const sa = await adminDB.superAdmin.findUnique({ where: { id } });
      if (!sa) throw new NotFoundError(USER_MANAGEMENT.ERROR.NOT_FOUND);

      const updateData: any = {};
      if (name !== undefined) updateData.name = name.trim();
      if (email !== undefined) {
        const trimmedEmail = email.trim().toLowerCase();
        if (trimmedEmail !== sa.email.toLowerCase()) {
          const dup = await adminDB.superAdmin.findFirst({
            where: { id: { not: id }, email: { equals: trimmedEmail, mode: 'insensitive' } },
          });
          if (dup) throw new ConflictError(USER_MANAGEMENT.ERROR.EMAIL_EXISTS);
          updateData.email = trimmedEmail;
        }
      }
      if (phone !== undefined) {
        const trimmedPhone = phone.trim();
        if (trimmedPhone !== sa.mobile) {
          const dup = await adminDB.superAdmin.findFirst({
            where: { id: { not: id }, mobile: trimmedPhone },
          });
          if (dup) throw new ConflictError(USER_MANAGEMENT.ERROR.PHONE_EXISTS);
          updateData.mobile = trimmedPhone;
        }
      }
      if (status !== undefined) {
        const settingToInactive = status !== UserStatus.ACTIVE;
        if (sa.isActive && settingToInactive && (req as any).user?.id === id) {
          throw new ConflictError('You can’t deactivate your own account. Ask another Super Admin.');
        }
        if (sa.isActive && settingToInactive) {
          const activeCount = await adminDB.superAdmin.count({ where: { isActive: true } });
          if (activeCount <= 1) {
            throw new ConflictError('Cannot suspend the last active Super Admin account');
          }
        }
        updateData.isActive = status === UserStatus.ACTIVE;
      }

      const updated = await adminDB.superAdmin.update({
        where: { id },
        data: updateData,
      });

      data = {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.mobile,
        userType: 'SUPER_ADMIN',
        role: 'SUPER_ADMIN',
        gymId: null,
        gymName: 'Platform SuperAdmin',
        status: updated.isActive ? UserStatus.ACTIVE : UserStatus.INACTIVE,
        lastLogin: updated.lastLogin,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      };
    } else {
      // The list shows one row per gym membership; the client sends the row's
      // gym so we edit that membership, not just the first one.
      const { membershipGymId } = req.body || {};
      if (role !== undefined && role !== null && !GYM_ROLES.includes(role)) throw new BadRequestError('Invalid gym role');
      if (status !== undefined && !STATUSES.includes(status)) throw new BadRequestError('Invalid status');

      const user = await adminDB.user.findUnique({
        where: { id },
        select: { id: true, name: true, email: true, phone: true, gymMemberships: { select: { id: true, gymId: true, role: true } } },
      });
      if (!user) throw new NotFoundError(USER_MANAGEMENT.ERROR.NOT_FOUND);

      const updateUserData: any = {};
      if (typeof name === 'string' && name.trim()) updateUserData.name = name.trim();
      if (typeof email === 'string' && email.trim()) {
        const trimmedEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) throw new BadRequestError('Invalid email address format');
        if (trimmedEmail !== user.email.toLowerCase()) updateUserData.email = trimmedEmail;
      }
      if (typeof phone === 'string' && phone.trim() && phone.trim() !== user.phone) updateUserData.phone = phone.trim();
      if (status !== undefined) updateUserData.status = status;

      const target =
        (membershipGymId && user.gymMemberships.find((m) => m.gymId === membershipGymId)) ||
        (!membershipGymId && user.gymMemberships.length === 1 ? user.gymMemberships[0] : undefined);
      if (membershipGymId && !target) throw new NotFoundError('This user is not a member of that gym');

      // Work out the gym role before and after this edit, to keep trainer profiles in step
      const before = target ? { gymId: target.gymId, role: target.role as string } : null;
      let after = before;
      if (target && (role || gymId)) after = { gymId: gymId || target.gymId, role: role || target.role };
      else if (!target && user.gymMemberships.length === 0 && gymId) after = { gymId, role: role || 'GYM_ADMIN' };
      const sameTrainer = before?.role === 'TRAINER' && after?.role === 'TRAINER' && before.gymId === after.gymId;
      const account = {
        id: user.id,
        name: updateUserData.name ?? user.name,
        email: updateUserData.email ?? user.email,
        phone: updateUserData.phone ?? user.phone,
      };
      const afterSchema = after?.role === 'TRAINER' && !sameTrainer ? await schemaOf(after.gymId) : null;
      if (afterSchema) await assertCanBeTrainer(afterSchema, account);

      const resultGymId = await adminDB.$transaction(async (tx) => {
        if (Object.keys(updateUserData).length) {
          await tx.user.update({ where: { id }, data: updateUserData });
        }

        if (target && (role || gymId)) {
          const newRole = (role || target.role) as GymRole;
          const newGymId = gymId || target.gymId;
          if (newRole === target.role && newGymId === target.gymId) return target.gymId;

          if (newGymId !== target.gymId) {
            const gymExists = await tx.gym.findUnique({ where: { id: newGymId }, select: { id: true } });
            if (!gymExists) throw new NotFoundError('Selected gym was not found');
          }
          // Demoting or moving the only admin would orphan the gym
          if (target.role === 'GYM_ADMIN' && (newRole !== 'GYM_ADMIN' || newGymId !== target.gymId)) {
            await assertNotLastGymAdmin(tx, target);
          }
          await tx.gymUser.update({ where: { id: target.id }, data: { gymId: newGymId, role: newRole } });
          return newGymId;
        }

        // Unassigned user being given a gym
        if (!target && user.gymMemberships.length === 0 && gymId) {
          const gymExists = await tx.gym.findUnique({ where: { id: gymId }, select: { id: true } });
          if (!gymExists) throw new NotFoundError('Selected gym was not found');
          await tx.gymUser.create({
            data: { userId: id, gymId, role: (role || 'GYM_ADMIN') as GymRole, status: UserStatus.ACTIVE },
          });
          return gymId as string;
        }
        return target?.gymId ?? null;
      });

      // Trainer profiles live in each gym's own schema (outside the transaction above)
      if (before?.role === 'TRAINER' && !sameTrainer) {
        const oldSchema = await schemaOf(before.gymId);
        if (oldSchema) await removeTrainerProfile(oldSchema, id);
      }
      if (afterSchema) await ensureTrainerProfile(afterSchema, account);
      if (updateUserData.name || updateUserData.email || updateUserData.phone) {
        for (const m of user.gymMemberships.filter((x) => x.role === 'TRAINER' && !(before?.gymId === x.gymId && !sameTrainer))) {
          const sch = await schemaOf(m.gymId);
          if (sch) await syncTrainerProfile(sch, account);
        }
      }

      const finalUser = await adminDB.user.findUnique({
        where: { id },
        select: {
          id: true, name: true, email: true, phone: true, status: true, lastLogin: true, createdAt: true, updatedAt: true,
          gymMemberships: resultGymId
            ? { where: { gymId: resultGymId }, select: { role: true, gymId: true, gym: { select: { name: true } } } }
            : { take: 0, select: { role: true, gymId: true, gym: { select: { name: true } } } },
        },
      });
      const gm = finalUser!.gymMemberships[0];

      data = {
        id: finalUser!.id,
        name: finalUser!.name,
        email: finalUser!.email,
        phone: finalUser!.phone,
        userType: 'GYM_USER',
        role: gm?.role || 'UNASSIGNED',
        gymId: gm?.gymId || null,
        gymName: gm?.gym?.name || null,
        status: finalUser!.status,
        lastLogin: finalUser!.lastLogin,
        createdAt: finalUser!.createdAt,
        updatedAt: finalUser!.updatedAt,
      };
    }

    return res.status(200).json({
      status: true,
      message: USER_MANAGEMENT.SUCCESS.UPDATED,
      data,
    });
  } catch (rawError: any) {
    const error = mapPrismaConflict(rawError);
    LoggerInstance.error('SuperAdmin update user error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to update user account',
    });
  }
}

async function handleToggleStatus(id: string, req: NextApiRequest, res: NextApiResponse) {
  try {
    const { userType } = req.body || {};
    const type = userType === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'GYM_USER';

    let data: UserResponseDTO;

    if (type === 'SUPER_ADMIN') {
      const sa = await adminDB.superAdmin.findUnique({ where: { id } });
      if (!sa) throw new NotFoundError(USER_MANAGEMENT.ERROR.NOT_FOUND);
      if (sa.isActive && (req as any).user?.id === id) {
        throw new ConflictError('You can’t deactivate your own account. Ask another Super Admin.');
      }

      if (sa.isActive) {
        const activeCount = await adminDB.superAdmin.count({ where: { isActive: true } });
        if (activeCount <= 1) {
          throw new ConflictError('Cannot suspend the last active Super Admin account');
        }
      }

      const updated = await adminDB.superAdmin.update({
        where: { id },
        data: { isActive: !sa.isActive },
      });

      data = {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.mobile,
        userType: 'SUPER_ADMIN',
        role: 'SUPER_ADMIN',
        gymId: null,
        gymName: 'Platform SuperAdmin',
        status: updated.isActive ? UserStatus.ACTIVE : UserStatus.INACTIVE,
        lastLogin: updated.lastLogin,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      };
    } else {
      const user = await adminDB.user.findUnique({
        where: { id },
        include: { gymMemberships: { include: { gym: true } } },
      });
      if (!user) throw new NotFoundError(USER_MANAGEMENT.ERROR.NOT_FOUND);

      const nextStatus = user.status === UserStatus.ACTIVE ? UserStatus.INACTIVE : UserStatus.ACTIVE;

      const updated = await adminDB.user.update({
        where: { id },
        data: { status: nextStatus },
        include: { gymMemberships: { include: { gym: true } } },
      });

      const primaryGm = updated.gymMemberships[0];

      data = {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        userType: 'GYM_USER',
        role: primaryGm?.role || '',
        gymId: primaryGm?.gymId || null,
        gymName: primaryGm?.gym?.name || '',
        status: updated.status,
        lastLogin: updated.lastLogin,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      };
    }

    return res.status(200).json({
      status: true,
      message: USER_MANAGEMENT.SUCCESS.STATUS_TOGGLED,
      data,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin toggle user status error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to update user status',
    });
  }
}

async function handleDelete(id: string, req: NextApiRequest, res: NextApiResponse) {
  try {
    const userTypeParam = req.query.userType;
    const userType = userTypeParam === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'GYM_USER';

    if (userType === 'SUPER_ADMIN') {
      const sa = await adminDB.superAdmin.findUnique({ where: { id } });
      if (!sa) throw new NotFoundError(USER_MANAGEMENT.ERROR.NOT_FOUND);
      if ((req as any).user?.id === id) {
        throw new ConflictError('You can’t delete your own account. Ask another Super Admin.');
      }

      const count = await adminDB.superAdmin.count();
      if (count <= 1) {
        throw new ConflictError('Cannot delete the last Super Admin account');
      }

      await adminDB.superAdmin.delete({ where: { id } });
    } else {
      // A row is one gym membership. With ?gymId the user is removed from that
      // gym only; the login is deleted when it was their last gym (or no gymId).
      const gymIdParam = typeof req.query.gymId === 'string' && req.query.gymId ? req.query.gymId : '';

      const removedTrainerGyms: string[] = [];
      const message = await adminDB.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id },
          select: { id: true, gymMemberships: { select: { id: true, gymId: true, role: true, gym: { select: { name: true } } } } },
        });
        if (!user) throw new NotFoundError(USER_MANAGEMENT.ERROR.NOT_FOUND);

        if (gymIdParam && user.gymMemberships.length > 1) {
          const membership = user.gymMemberships.find((m) => m.gymId === gymIdParam);
          if (!membership) throw new NotFoundError('This user is not a member of that gym');
          await assertNotLastGymAdmin(tx, membership);
          await tx.gymUser.delete({ where: { id: membership.id } });
          if (membership.role === 'TRAINER') removedTrainerGyms.push(membership.gymId);
          return `Removed from ${membership.gym.name}. Their login stays active for their other gyms.`;
        }

        for (const m of user.gymMemberships) await assertNotLastGymAdmin(tx, m);
        await tx.user.delete({ where: { id } }); // memberships cascade
        removedTrainerGyms.push(...user.gymMemberships.filter((m) => m.role === 'TRAINER').map((m) => m.gymId));
        return USER_MANAGEMENT.SUCCESS.DELETED;
      });

      // Same as "Remove trainer" on the gym's Trainers page: profile removed, members unassigned
      for (const gid of removedTrainerGyms) {
        const sch = await schemaOf(gid);
        if (sch) await removeTrainerProfile(sch, id).catch((e) => LoggerInstance.error('Trainer profile cleanup failed: %o', e?.message || e));
      }

      return res.status(200).json({ status: true, message, data: { id } });
    }

    return res.status(200).json({
      status: true,
      message: USER_MANAGEMENT.SUCCESS.DELETED,
      data: { id },
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin delete user error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to delete user account',
    });
  }
}

export default withSuperAdminAuth(handler);
