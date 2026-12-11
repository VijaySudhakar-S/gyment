/**
 * Team "All" list: front-desk/admin logins (admin DB) and trainers (gym DB) in one paged list.
 * A gym's team is small (plan-limited), so both sides are read in full and paged here.
 */
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { pageMeta } from '@/lib/gymadmin/http';
import { listStaff } from './staff';
import { coachUserIds, listTrainers } from './trainers';
import type { TeamCounts, TeamList, TeamListQuery, TeamRow } from '@/types/team';

const MAX = 500;
/** Trainers first, then front desk, then admins (owner leads the admins). */
const order = (r: TeamRow) => (r.kind === 'trainer' ? 0 : r.item.role === 'RECEPTIONIST' ? 1 : r.item.isOwner ? 2 : 3);
const active = (r: TeamRow) => r.item.status === 'ACTIVE';

export async function listTeam(
  db: TenantPrismaClient,
  gymId: string,
  meId: string,
  withTrainers: boolean,
  q: Required<Pick<TeamListQuery, 'status'>> & { search: string; page: number; pageSize: number },
): Promise<TeamList> {
  const [staff, trainers] = await Promise.all([
    listStaff(gymId, meId, { role: 'all', status: 'all', search: q.search, page: 1, pageSize: MAX }),
    withTrainers ? listTrainers(db, gymId, { status: 'all', search: q.search, page: 1, pageSize: MAX }) : Promise.resolve(null),
  ]);
  const coaches = await coachUserIds(db, staff.items.filter((m) => m.role === 'GYM_ADMIN').map((m) => m.userId));
  const everyone: TeamRow[] = [
    ...(trainers?.items ?? []).map((item) => ({ kind: 'trainer' as const, item })),
    ...staff.items.map((item) => ({ kind: 'staff' as const, item: { ...item, coach: coaches.has(item.userId) } })),
  ].sort((a, b) => order(a) - order(b) || a.item.name.localeCompare(b.item.name));

  const counts: TeamCounts = { all: everyone.length, active: 0, inactive: 0, trainers: 0, frontDesk: 0, admins: 0 };
  for (const r of everyone) {
    if (active(r)) counts.active++;
    else counts.inactive++;
    if (r.kind === 'trainer') counts.trainers++;
    else if (r.item.role === 'RECEPTIONIST') counts.frontDesk++;
    else counts.admins++;
  }

  const rows = q.status === 'all' ? everyone : everyone.filter((r) => active(r) === (q.status === 'active'));
  const meta = pageMeta(rows.length, q.page, q.pageSize);
  return { ...meta, items: rows.slice((meta.page - 1) * meta.pageSize, meta.page * meta.pageSize), counts };
}
