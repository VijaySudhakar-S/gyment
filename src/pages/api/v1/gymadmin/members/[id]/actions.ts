/**
 * POST /api/v1/gymadmin/members/:id/actions  { action, ...payload }
 * Every non-money action on the member page (check-in, freeze, free days, plan change,
 * trainer, health info, notes, measurements). Each one is written to the activity history.
 */
import { publishGymEvent } from '@/lib/realtime/gymEvents';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import * as A from '@/lib/gymadmin/members/actions';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';
import { can, requireDiscountAllowed, requirePermission } from '@/lib/gymadmin/permissions';
import type { PermissionKey } from '@/constants/staffPermissions';
import { getGymEntitlements } from '@/lib/auth/entitlements';
import { FEATURE_LABELS } from '@/data/plans';
import type { FeatureKey } from '@/constants/planFeatures';

/** Which plan feature each action needs (on top of member management). */
const NEEDS: Record<string, FeatureKey> = {
  checkin: 'attendance_front_desk',
  remove_checkin: 'attendance_front_desk',
  freeze: 'membership_management',
  end_freeze: 'membership_management',
  add_days: 'membership_management',
  change_plan: 'membership_management',
  set_trainer: 'trainer_workouts',
};

const MESSAGES: Record<string, string> = {
  checkin: 'Checked in.',
  remove_checkin: 'Check-in removed.',
  freeze: 'Membership frozen. The end date moved later.',
  end_freeze: 'Freeze ended.',
  add_days: 'Free days added.',
  change_plan: 'Plan changed.',
  set_trainer: 'Trainer updated.',
  health: 'Health info saved.',
  add_note: 'Note added.',
  delete_note: 'Note deleted.',
  add_measurement: 'Measurements saved.',
  delete_measurement: 'Entry deleted.',
};

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const db = req.db!;
  const id = String(req.query.id || '');
  const body = req.body || {};
  const who = req.user!.name;
  try {
    const member = await db.member.findUnique({ where: { id }, select: { id: true } });
    if (!member) throw new TeamError('Member not found.', 404);
    const action = String(body.action || '');
    const ent = await getGymEntitlements(req.user!.gymId);
    const need = [NEEDS[action], action === 'change_plan' && Number(body.paidAmount) > 0 ? ('payments' as FeatureKey) : undefined].filter(Boolean) as FeatureKey[];
    const missing = need.find((f) => !ent?.enabledFeatures[f]);
    if (missing) throw new TeamError(`${FEATURE_LABELS[missing] || missing} isn't included in your ${ent?.planName ?? 'current'} plan.`, 403, null, 'FEATURE_NOT_IN_PLAN');
    // who may do what (owner: everything; front desk: per Settings → Staff permissions)
    const PERM: Record<string, PermissionKey> = { checkin: 'checkin', remove_checkin: 'checkin', freeze: 'members.manage', end_freeze: 'members.manage', add_days: 'members.manage', change_plan: 'members.manage' };
    await requirePermission(req, PERM[action] ?? 'members.edit');
    if (action === 'change_plan') await requireDiscountAllowed(req, body.discount);
    if (action === 'remove_checkin' && !(await can(req, 'checkin.undo_any'))) {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      if (body.day && String(body.day) !== today) throw new TeamError('You can only undo today’s check-ins. Ask the gym owner for older ones.', 403, null, 'NO_PERMISSION');
    }
    let r: unknown;
    switch (action) {
      case 'checkin': { const c = await A.checkIn(db, id, who, body); publishGymEvent(req.user!.gymId, { type: 'checkin', id: c.id, memberId: id }); r = c; break; }
      case 'remove_checkin': r = await A.removeCheckIn(db, id, who, body); publishGymEvent(req.user!.gymId, { type: 'uncheck', memberId: id }); break;
      case 'freeze': r = await A.freezeMembership(db, id, who, body); break;
      case 'end_freeze': r = await A.endFreeze(db, id, who); break;
      case 'add_days': r = await A.addFreeDays(db, id, who, body); break;
      case 'change_plan': r = await A.changePlan(db, id, who, req.user!.id, body); break;
      case 'set_trainer': r = await A.setTrainer(db, id, who, body); break;
      case 'health': r = await A.updateHealth(db, id, who, body); break;
      case 'add_note': r = await A.addNote(db, id, who, body, req.user!.id); break;
      case 'delete_note': r = await A.deleteNote(db, id, body); break;
      case 'add_measurement': r = await A.addMeasurement(db, id, who, body); break;
      case 'delete_measurement': r = await A.deleteMeasurement(db, id, body); break;
      default: throw new TeamError('Unknown action.', 400);
    }
    return ok(res, r, MESSAGES[action]);
  } catch (e) {
    return sendTeamError(res, e, 'Could not update the member.');
  }
}

export default withGymAuth(withPlan({ feature: 'member_management' }, handler));
