/**
 * GET /api/v1/gymadmin/activity?group=all|money|checkin|plan|member&actor=&search=&page=
 * Gym-wide history of member actions with who did them. Gym owner only.
 */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { ok, pageMeta, parsePaging, pick, sendTeamError } from '@/lib/gymadmin/http';
import type { ActivityGroup, ActivityLogItem } from '@/types/activityLog';

const GROUPS: Record<Exclude<ActivityGroup, 'all'>, string[]> = {
  money: ['payment', 'renew', 'discount'],
  checkin: ['checkin', 'checkin_removed'],
  plan: ['plan_change', 'cancel', 'freeze', 'unfreeze', 'extend'],
  member: ['profile', 'health', 'measure', 'note', 'trainer', 'workout'],
};

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  if (req.user!.role !== 'GYM_ADMIN') return res.status(403).json({ status: false, code: 'NO_PERMISSION', message: 'Only the gym owner can see the activity log.' });
  try {
    const { page, pageSize, skip, search } = parsePaging(req.query, 20);
    const group = pick(req.query.group, ['all', 'money', 'checkin', 'plan', 'member'] as const, 'all');
    const actor = String(req.query.actor ?? '').trim().slice(0, 80);
    const where = {
      ...(group !== 'all' ? { type: { in: GROUPS[group] } } : {}),
      ...(actor ? { actorName: { contains: actor, mode: 'insensitive' as const } } : {}),
      ...(search ? { OR: [{ text: { contains: search, mode: 'insensitive' as const } }, { member: { OR: [{ firstName: { contains: search, mode: 'insensitive' as const } }, { phone: { contains: search } }, { memberCode: { contains: search, mode: 'insensitive' as const } }] } }] } : {}),
    };
    const [total, rows] = await Promise.all([
      req.db!.memberActivity.count({ where }),
      req.db!.memberActivity.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        select: { id: true, type: true, text: true, actorName: true, createdAt: true, member: { select: { id: true, firstName: true, lastName: true, memberCode: true } } },
      }),
    ]);
    const items: ActivityLogItem[] = rows.map((r) => ({
      id: r.id,
      type: r.type,
      text: r.text,
      actorName: r.actorName,
      at: r.createdAt.toISOString(),
      member: { id: r.member.id, name: `${r.member.firstName} ${r.member.lastName}`.trim(), code: r.member.memberCode },
    }));
    return ok(res, { items, ...pageMeta(total, page, pageSize) });
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the activity log.');
  }
}

export default withGymAuth(handler);
