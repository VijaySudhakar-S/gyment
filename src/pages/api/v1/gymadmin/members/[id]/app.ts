/**
 * GET  /api/v1/gymadmin/members/:id/app                    → member-app status
 * POST /api/v1/gymadmin/members/:id/app { action: 'invite' } → one-time WhatsApp link (7 days)
 * POST /api/v1/gymadmin/members/:id/app { action: 'off' | 'on' } → app access for this gym
 * Owner and front desk. Plan: member app.
 */
import type { NextApiResponse } from 'next';
import { adminDB } from '@loaders/prisma';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { createInvite } from '@/lib/member-app/auth';
import { linkMember } from '@/lib/member-app/directory';
import { okJson, sendMemberError } from '@/lib/member-app/http';
import { logActivity } from '@/lib/gymadmin/members/actions';
import type { MemberAppStatus } from '@/types/memberApp';

async function status(gymId: string, memberId: string): Promise<MemberAppStatus> {
  const r = await adminDB.memberDirectory.findUnique({
    where: { gymId_memberId: { gymId, memberId } },
    select: { appAccess: true, pinHash: true, invitedAt: true, joinedAt: true, lastSeenAt: true },
  });
  const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
  return {
    state: !r ? 'not_invited' : !r.appAccess ? 'off' : r.pinHash ? 'active' : r.invitedAt ? 'invited' : 'not_invited',
    invitedAt: iso(r?.invitedAt),
    joinedAt: iso(r?.joinedAt),
    lastSeenAt: iso(r?.lastSeenAt),
  };
}

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (!['GYM_ADMIN', 'RECEPTIONIST'].includes(req.user!.role)) return res.status(403).json({ status: false, message: 'Only the owner and front desk can manage app access.' });
  const id = String(req.query.id || '');
  const gymId = req.user!.gymId;
  const db = req.db!;
  try {
    const m = await db.member.findUnique({ where: { id }, select: { id: true, phone: true } });
    if (!m) return res.status(404).json({ status: false, message: 'Member not found.' });
    if (req.method === 'GET') return okJson(res, await status(gymId, id));
    if (req.method !== 'POST') {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ status: false, message: 'Method Not Allowed' });
    }
    const action = req.body?.action;
    if (action === 'invite') {
      const inv = await createInvite(gymId, req.user!.schemaName, id);
      await logActivity(db, id, 'profile', 'Sent the member app link', req.user!.name);
      return okJson(res, { invite: inv, status: await status(gymId, id) }, 'Link ready');
    }
    if (action === 'off' || action === 'on') {
      await linkMember(gymId, id, m.phone);
      // turning off also clears this gym's PIN, so turning on again needs a fresh link
      await adminDB.memberDirectory.updateMany({ where: { gymId, memberId: id }, data: action === 'off' ? { appAccess: false, pinHash: null } : { appAccess: true } });
      if (action === 'off') await adminDB.memberInvite.deleteMany({ where: { gymId, memberId: id, usedAt: null } });
      await logActivity(db, id, 'profile', action === 'off' ? 'Turned off member app access' : 'Turned on member app access', req.user!.name);
      return okJson(res, await status(gymId, id), action === 'off' ? 'App access turned off' : 'App access turned on');
    }
    return res.status(400).json({ status: false, message: 'Unknown action.' });
  } catch (e) {
    return sendMemberError(res, e, 'Could not update app access.');
  }
}

export default withGymAuth(withPlan({ feature: 'member_app' }, handler));
