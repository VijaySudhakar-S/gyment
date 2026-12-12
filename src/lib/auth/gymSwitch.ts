/**
 * One login can belong to several gyms (owner of branches, a trainer at two gyms…).
 * List them for the "Switch gym" menu, and issue a fresh session for the chosen one —
 * with the same rules as login (gym active, subscription current).
 */
import { adminDB } from '@loaders/prisma';
import { generateLoginToken } from '@helpers/index';
import type { RoleType } from '@interface/auth';
import type { MyGym } from '@/types/gymSwitch';

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

export class SwitchError extends Error {
  constructor(message: string, public http = 400, public code: string | null = null) { super(message); }
}

async function memberships(userId: string) {
  return adminDB.gymUser.findMany({
    where: { userId, status: 'ACTIVE' },
    select: {
      gymId: true,
      role: true,
      isPrimary: true,
      gym: {
        select: {
          id: true, name: true, code: true, location: true, city: true, status: true,
          subscriptions: {
            where: { OR: [{ status: { in: ['ACTIVE', 'TRIAL'] }, renewalDate: { gte: startOfToday() }, startDate: { lte: new Date() } }, { status: 'PAST_DUE' }] },
            select: { status: true, plan: { select: { name: true } } },
            orderBy: { startDate: 'desc' },
            take: 1,
          },
        },
      },
    },
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
  });
}

export async function listMyGyms(userId: string, currentGymId: string): Promise<MyGym[]> {
  const rows = await memberships(userId);
  return rows.map((m) => {
    const sub = m.gym.subscriptions[0] ?? null;
    const open = m.gym.status !== 'SUSPENDED' && m.gym.status !== 'INACTIVE' && Boolean(sub);
    return {
      gymId: m.gym.id,
      name: m.gym.name,
      place: m.gym.location || m.gym.city || m.gym.code,
      role: m.role,
      current: m.gym.id === currentGymId,
      canOpen: open,
      status: !open ? (m.gym.status === 'SUSPENDED' || !sub ? 'Paused' : 'Inactive') : sub!.status === 'TRIAL' ? 'Trial' : 'Active',
      planName: sub?.plan?.name ?? null,
    };
  });
}

export async function switchGym(userId: string, gymId: string) {
  const user = await adminDB.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phone: true, status: true } });
  if (!user || user.status !== 'ACTIVE') throw new SwitchError('Your account is not active.', 403);
  const m = (await memberships(userId)).find((x) => x.gymId === gymId);
  if (!m) throw new SwitchError('You don’t have access to this gym.', 403);
  if (m.gym.status === 'INACTIVE') throw new SwitchError('This gym account is currently inactive.', 403);
  if (m.gym.status === 'SUSPENDED' || !m.gym.subscriptions[0]) throw new SwitchError('This gym’s subscription has ended. Ask the gym owner or contact support.', 403, 'SUBSCRIPTION_EXPIRED');

  const jwtRole: RoleType = m.role === 'TRAINER' ? 'TRAINER' : m.role === 'RECEPTIONIST' ? 'FRONT_DESK' : 'GYM_ADMIN';
  const tokens = generateLoginToken({ id: user.id, email: user.email, name: user.name, domain: m.gym.id, role: jwtRole });
  return {
    user: { id: user.id, email: user.email, name: user.name, phone: user.phone, role: m.role, gymId: m.gym.id, gymName: m.gym.name, gymCode: m.gym.code, status: user.status },
    token: tokens.token,
    refreshtoken: tokens.refreshtoken,
  };
}
