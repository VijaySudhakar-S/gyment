/**
 * Trainer app business logic. A trainer only ever sees:
 *  - the gym floor (today's check-ins) and a member lookup — names and membership state only
 *  - full details, notes, measurements and workouts for members ASSIGNED to them
 * Never phone numbers, dues or payments.
 */
import type { Prisma } from '@tenantDB/index';
import { adminDB, type TenantPrismaClient } from '@/lib/db/prisma';
import { InputError, pageMeta } from '@/lib/gymadmin/http';
import { getBranding, getRules } from '@/lib/gymadmin/settings/service';
import { getStaffPermissions } from '@/lib/gymadmin/permissions';
import { parseWorkoutBody } from '@/lib/workouts/validate';
import { logActivity } from '@/lib/gymadmin/members/actions';
import type { GymEntitlements } from '@/lib/auth/entitlements';
import type {
  MembershipState,
  TrainerFeatures,
  TrainerFloor,
  TrainerMe,
  TrainerMemberDetail,
  TrainerMemberList,
  TrainerMemberLite,
  TrainerMemberRow,
  TrainerWorkout,
  TrainerWorkoutExercise,
  TrainerMemberPatch,
  TrainerTemplate,
  TrainerTemplateList,
  TrainerLogDay,
  TrainerLeaderRow,
} from '@/types/trainer';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const fullName = (m: { firstName: string; lastName: string }) => `${m.firstName} ${m.lastName}`.trim();
const LIVE = { status: { not: 'CANCELLED' as const } };

export const trainerFeatures = (ent: GymEntitlements): TrainerFeatures => ({
  workouts: !!ent.enabledFeatures.trainer_workouts,
  progress: !!ent.enabledFeatures.member_progress && !!ent.enabledFeatures.trainer_workouts,
  branding: !!ent.enabledFeatures.custom_branding,
  streaks: !!ent.enabledFeatures.member_streaks && !!ent.enabledFeatures.trainer_workouts,
  logging: !!ent.enabledFeatures.workout_logging && !!ent.enabledFeatures.trainer_workouts,
  leaderboard: !!ent.enabledFeatures.member_leaderboard && !!ent.enabledFeatures.trainer_workouts,
});

/* ───────── shared shaping ───────── */

const liteSelect = (now: Date) =>
  ({
    id: true,
    firstName: true,
    lastName: true,
    memberCode: true,
    avatar: true,
    status: true,
    assignedTrainerId: true,
    subscriptions: { where: { ...LIVE, startDate: { lte: now } }, orderBy: { endDate: 'desc' }, take: 1, select: { endDate: true, plan: { select: { name: true } } } },
  }) satisfies Prisma.MemberSelect;

type LiteRow = Prisma.MemberGetPayload<{ select: ReturnType<typeof liteSelect> }>;

function membershipOf(m: LiteRow, now: Date): { state: MembershipState; ends: Date | null } {
  const s = m.subscriptions[0];
  if (m.status === 'FROZEN') return { state: 'frozen', ends: s?.endDate ?? null };
  if (!s) return { state: 'none', ends: null };
  if (s.endDate.getTime() <= now.getTime()) return { state: 'expired', ends: s.endDate };
  return { state: s.endDate.getTime() - now.getTime() <= 7 * DAY ? 'expiring' : 'active', ends: s.endDate };
}

function lite(m: LiteRow, trainerId: string, now: Date): TrainerMemberLite {
  const ms = membershipOf(m, now);
  return {
    id: m.id,
    name: fullName(m),
    memberCode: m.memberCode,
    avatar: m.avatar ?? null,
    membership: ms.state,
    planEnds: ms.ends ? ms.ends.toISOString() : null,
    mine: m.assignedTrainerId === trainerId,
  };
}

/* ───────── me ───────── */

export async function getMe(db: TenantPrismaClient, gymId: string, trainerId: string, ent: GymEntitlements): Promise<Omit<TrainerMe, 'asAdmin'>> {
  const features = trainerFeatures(ent);
  const [t, gym, branding, perms] = await Promise.all([
    db.trainer.findUnique({ where: { id: trainerId }, include: { _count: { select: { assignedMembers: true } } } }),
    adminDB.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true } }),
    features.branding ? getBranding(db) : Promise.resolve(null),
    getStaffPermissions(db),
  ]);
  if (!t || !gym) throw new InputError('Trainer not found.', 404);
  return {
    trainer: {
      id: t.id,
      name: t.name,
      phone: t.phone,
      email: t.email && !t.email.endsWith('@gyment.internal') ? t.email : null,
      specialization: t.specialization ?? null,
      bio: t.bio ?? null,
      status: t.status as TrainerMe['trainer']['status'],
      assignedMembers: features.workouts ? t._count.assignedMembers : 0,
    },
    gym: { id: gym.id, name: gym.name, logo: branding?.logo ?? null },
    planName: ent.planName,
    features,
    can: { checkIn: features.workouts && perms.trainer.checkin, seePhone: perms.trainer.phone, editHealth: features.workouts && perms.trainer.health },
  };
}

/* ───────── gym floor (plan: trainers) ───────── */

export async function getFloor(db: TenantPrismaClient, trainerId: string, withAssignments: boolean): Promise<TrainerFloor> {
  const now = new Date();
  const key = istDay(now);
  const rows = await db.attendance.findMany({
    where: { checkIn: { gte: dayStart(key) } },
    orderBy: { checkIn: 'desc' },
    take: 300,
    select: { checkIn: true, member: { select: liteSelect(now) } },
  });
  // one row per member (latest visit)
  const seen = new Set<string>();
  const items = rows
    .filter((r) => (seen.has(r.member.id) ? false : (seen.add(r.member.id), true)))
    .map((r) => {
      const l = lite(r.member, trainerId, now);
      return { ...l, mine: withAssignments && l.mine, checkInAt: r.checkIn.toISOString() };
    });
  return { date: key, total: items.length, mineCount: items.filter((i) => i.mine).length, items };
}

/** Find any member of the gym by name or member code (no phone search: trainers don't see numbers). */
export async function lookupMembers(db: TenantPrismaClient, trainerId: string, q: string, withAssignments: boolean): Promise<TrainerMemberLite[]> {
  const text = q.trim().slice(0, 60);
  if (text.length < 2) return [];
  const now = new Date();
  const where: Prisma.MemberWhereInput = /^m?\d{1,8}$/i.test(text)
    ? { memberCode: { contains: text.toUpperCase() } }
    : {
        AND: text
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 3)
          .map((t) => ({ OR: [{ firstName: { contains: t, mode: 'insensitive' as const } }, { lastName: { contains: t, mode: 'insensitive' as const } }] })),
      };
  const rows = await db.member.findMany({ where, select: liteSelect(now), orderBy: { firstName: 'asc' }, take: 20 });
  return rows.map((r) => {
    const l = lite(r, trainerId, now);
    return { ...l, mine: withAssignments && l.mine };
  });
}

/* ───────── my members (plan: trainer_workouts) ───────── */

export type MyMembersFilter = 'all' | 'no_workout' | 'inactive';

const filterWhere = (trainerId: string, f: MyMembersFilter, since14: Date): Prisma.MemberWhereInput => {
  const base: Prisma.MemberWhereInput = { assignedTrainerId: trainerId };
  if (f === 'no_workout') return { ...base, workoutPlans: { none: { isActive: true } } };
  if (f === 'inactive') return { ...base, attendances: { none: { checkIn: { gte: since14 } } } };
  return base;
};

export async function listMyMembers(
  db: TenantPrismaClient,
  trainerId: string,
  q: { page: number; pageSize: number; search: string; filter: MyMembersFilter },
): Promise<TrainerMemberList> {
  const now = new Date();
  // "Not coming" uses the gym's own rule (Settings → Rules)
  const awayDays = (await getRules(db)).awayDays;
  const since14 = new Date(now.getTime() - awayDays * DAY);
  const since30 = new Date(now.getTime() - 30 * DAY);
  const search: Prisma.MemberWhereInput = q.search
    ? { OR: [{ firstName: { contains: q.search, mode: 'insensitive' } }, { lastName: { contains: q.search, mode: 'insensitive' } }, { memberCode: { contains: q.search.toUpperCase() } }] }
    : {};
  const where: Prisma.MemberWhereInput = { AND: [filterWhere(trainerId, q.filter, since14), search] };

  const [total, all, noWorkout, notComing] = await Promise.all([
    db.member.count({ where }),
    db.member.count({ where: filterWhere(trainerId, 'all', since14) }),
    db.member.count({ where: filterWhere(trainerId, 'no_workout', since14) }),
    db.member.count({ where: filterWhere(trainerId, 'inactive', since14) }),
  ]);
  const meta = pageMeta(total, q.page, q.pageSize);
  const rows = await db.member.findMany({
    where,
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    skip: (meta.page - 1) * meta.pageSize,
    take: meta.pageSize,
    select: {
      ...liteSelect(now),
      goal: true,
      attendances: { orderBy: { checkIn: 'desc' }, take: 1, select: { checkIn: true } },
      _count: { select: { attendances: { where: { checkIn: { gte: since30 } } }, workoutPlans: { where: { isActive: true } } } },
    },
  });
  const items: TrainerMemberRow[] = rows.map((r) => ({
    ...lite(r, trainerId, now),
    goal: r.goal ?? null,
    lastVisit: r.attendances[0]?.checkIn.toISOString() ?? null,
    visits30: r._count.attendances,
    activeWorkouts: r._count.workoutPlans,
  }));
  return { items, ...meta, counts: { all, noWorkout, notComing }, awayDays };
}

/** Throws 404/403 unless the member exists and is assigned to this trainer. */
export async function assertMyMember(db: TenantPrismaClient, trainerId: string, memberId: string) {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { id: true, assignedTrainerId: true } });
  if (!m) throw new InputError('Member not found.', 404);
  if (m.assignedTrainerId !== trainerId) throw new InputError('This member isn’t assigned to you. Ask the gym owner to assign them.', 403, null, 'NOT_ASSIGNED');
  return m;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function workoutView(w: { id: string; title: string; notes: string | null; exercises: unknown; isActive: boolean; updatedAt: Date; trainer?: { name: string } | null }): TrainerWorkout {
  return {
    id: w.id,
    title: w.title,
    notes: w.notes ?? null,
    exercises: (Array.isArray(w.exercises) ? w.exercises : []) as TrainerWorkoutExercise[],
    isActive: w.isActive,
    trainerName: w.trainer?.name ?? null,
    updatedAt: w.updatedAt.toISOString(),
  };
}

export async function getMyMember(
  db: TenantPrismaClient,
  trainer: { id: string; name: string; userId: string },
  memberId: string,
  features: TrainerFeatures,
): Promise<TrainerMemberDetail> {
  await assertMyMember(db, trainer.id, memberId);
  const seePhone = (await getStaffPermissions(db)).trainer.phone;
  const now = new Date();
  const since90 = new Date(now.getTime() - 90 * DAY);
  const since30 = new Date(now.getTime() - 30 * DAY);
  const m = await db.member.findUnique({
    where: { id: memberId },
    select: {
      ...liteSelect(now),
      goal: true,
      gender: true,
      dob: true,
      joinedDate: true,
      medicalNotes: true,
      phone: true,
      emergencyName: true,
      emergencyPhone: true,
      attendances: { where: { checkIn: { gte: since90 } }, orderBy: { checkIn: 'desc' }, select: { checkIn: true } },
      memberNotes: { orderBy: { createdAt: 'desc' }, take: 50 },
      measurements: features.progress ? { orderBy: { date: 'desc' }, take: 50 } : false,
      workoutPlans: { orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }], take: 30, include: { trainer: { select: { name: true } } } },
    },
  });
  if (!m) throw new InputError('Member not found.', 404);

  const base = lite(m, trainer.id, now);
  const visitDays = [...new Set(m.attendances.map((a) => istDay(a.checkIn)))];
  // Check-ins card: same rules as the gym app's member profile
  const daySet = new Set(visitDays);
  const todayKey = istDay(now);
  let streak = 0;
  for (let i = daySet.has(todayKey) ? 0 : 1; i < 90; i++) {
    if (daySet.has(istDay(new Date(now.getTime() - i * DAY)))) streak++;
    else break;
  }
  const monthStart = dayStart(`${todayKey.slice(0, 7)}-01`);
  const checkIns = {
    thisMonth: m.attendances.filter((a) => a.checkIn >= monthStart).length,
    perWeek: Math.round((m.attendances.filter((a) => a.checkIn.getTime() >= now.getTime() - 28 * DAY).length / 4) * 10) / 10,
    streak,
  };
  const age = m.dob ? Math.floor((now.getTime() - m.dob.getTime()) / (365.25 * DAY)) : null;
  return {
    ...base,
    goal: m.goal ?? null,
    lastVisit: m.attendances[0]?.checkIn.toISOString() ?? null,
    visits30: m.attendances.filter((a) => a.checkIn >= since30).length,
    activeWorkouts: m.workoutPlans.filter((w) => w.isActive).length,
    checkedInToday: visitDays.includes(istDay(now)),
    phone: seePhone ? m.phone : null,
    emergencyName: m.emergencyName ?? null,
    emergencyPhone: seePhone ? m.emergencyPhone ?? null : null,
    gender: m.gender,
    age,
    joinedDate: m.joinedDate.toISOString(),
    planName: m.subscriptions[0]?.plan.name ?? null,
    medicalNotes: m.medicalNotes ?? null,
    visitDays,
    checkIns,
    notes: m.memberNotes.map((n) => ({ id: n.id, body: n.body, authorName: n.authorName ?? null, createdAt: n.createdAt.toISOString(), mine: n.authorId ? n.authorId === trainer.userId : n.authorName === trainer.name })),
    measurements: features.progress
      ? (m.measurements || []).map((x) => ({
          id: x.id,
          date: istDay(x.date),
          weightKg: num(x.weightKg),
          bodyFat: num(x.bodyFat),
          chestCm: num(x.chestCm),
          waistCm: num(x.waistCm),
          hipsCm: num(x.hipsCm),
          armsCm: num(x.armsCm),
          note: x.note ?? null,
          byMember: x.addedBy === 'member',
        }))
      : null,
    workouts: m.workoutPlans.map(workoutView),
    logs: features.logging ? await recentLogs(db, memberId) : null,
  };
}

/* ───────── workouts (plan: trainer_workouts) ───────── */

const asInputError = (e: unknown): never => {
  const err = e as { statusCode?: number; message?: string };
  if (err?.statusCode === 400) throw new InputError(err.message || 'Check the workout plan.', 400);
  throw e;
};

export async function createWorkout(db: TenantPrismaClient, trainer: { id: string; name: string }, memberId: string, body: unknown) {
  const trainerId = trainer.id;
  await assertMyMember(db, trainerId, memberId);
  let data: ReturnType<typeof parseWorkoutBody>;
  try {
    data = parseWorkoutBody(body);
  } catch (e) {
    return asInputError(e);
  }
  const w = await db.workoutPlan.create({
    data: { memberId, trainerId, title: data.title!, notes: data.notes ?? null, isActive: data.isActive ?? true, exercises: data.exercises as unknown as Prisma.InputJsonValue },
    include: { trainer: { select: { name: true } } },
  });
  await logActivity(db, memberId, 'workout', `Created the workout plan “${w.title}”`, trainer.name);
  return workoutView(w);
}

async function myWorkout(db: TenantPrismaClient, trainerId: string, workoutId: string) {
  const w = await db.workoutPlan.findUnique({ where: { id: workoutId }, select: { id: true, title: true, memberId: true, member: { select: { assignedTrainerId: true } } } });
  if (!w) throw new InputError('Workout plan not found.', 404);
  if (w.member.assignedTrainerId !== trainerId) throw new InputError('You can only change workouts for members assigned to you.', 403, null, 'NOT_ASSIGNED');
  return w;
}

export async function updateWorkout(db: TenantPrismaClient, trainer: { id: string; name: string }, workoutId: string, body: unknown) {
  const before = await myWorkout(db, trainer.id, workoutId);
  let data: ReturnType<typeof parseWorkoutBody>;
  try {
    data = parseWorkoutBody(body, true);
  } catch (e) {
    return asInputError(e);
  }
  const w = await db.workoutPlan.update({
    where: { id: workoutId },
    data: { ...data, exercises: data.exercises as unknown as Prisma.InputJsonValue | undefined },
    include: { trainer: { select: { name: true } } },
  });
  const what = data.exercises || data.title ? 'Updated' : data.isActive === false ? 'Hid' : data.isActive ? 'Showed' : 'Updated';
  await logActivity(db, before.memberId, 'workout', `${what} the workout plan “${w.title}”`, trainer.name);
  return workoutView(w);
}

export async function deleteWorkout(db: TenantPrismaClient, trainer: { id: string; name: string }, workoutId: string) {
  const w = await myWorkout(db, trainer.id, workoutId);
  await db.workoutPlan.delete({ where: { id: workoutId } });
  await logActivity(db, w.memberId, 'workout', `Deleted the workout plan “${w.title}”`, trainer.name);
  return { id: workoutId };
}

/* ───────── goal & health (plan: trainer_workouts) ───────── */

export async function updateMyMember(db: TenantPrismaClient, trainer: { id: string; name: string }, memberId: string, body: TrainerMemberPatch, canEditHealth: boolean) {
  await assertMyMember(db, trainer.id, memberId);
  const data: Prisma.MemberUpdateInput = {};
  if (body.goal !== undefined) data.goal = String(body.goal ?? '').trim().slice(0, 200) || null;
  if (body.medicalNotes !== undefined) {
    if (!canEditHealth) throw new InputError('Editing health notes is turned off for trainers. Ask the gym owner.', 403, null, 'NO_PERMISSION');
    data.medicalNotes = String(body.medicalNotes ?? '').trim().slice(0, 1000) || null;
  }
  if (!Object.keys(data).length) throw new InputError('Nothing to save.', 400);
  await db.member.update({ where: { id: memberId }, data });
  await db.memberActivity.create({ data: { memberId, type: 'profile', text: data.medicalNotes !== undefined ? 'Trainer updated health notes' : 'Trainer updated the goal', actorName: trainer.name } }).catch(() => undefined);
  return { id: memberId };
}

/* ───────── shared workout templates (plan: trainer_workouts) ───────── */

/** `trainerId` = the viewer's trainer profile (null for a gym admin, who may edit any template). */
const templateView = (t: { id: string; title: string; notes: string | null; exercises: unknown; createdById: string | null; updatedAt: Date; createdBy?: { name: string } | null }, trainerId: string | null): TrainerTemplate => ({
  id: t.id,
  title: t.title,
  notes: t.notes ?? null,
  exercises: (Array.isArray(t.exercises) ? t.exercises : []) as TrainerWorkoutExercise[],
  createdBy: t.createdBy?.name ?? null,
  mine: !!trainerId && t.createdById === trainerId,
  canEdit: trainerId === null || t.createdById === trainerId,
  updatedAt: t.updatedAt.toISOString(),
});

export async function listTemplates(db: TenantPrismaClient, trainerId: string | null, q: { page: number; pageSize: number; search: string }): Promise<TrainerTemplateList> {
  const where: Prisma.WorkoutTemplateWhereInput = q.search ? { title: { contains: q.search, mode: 'insensitive' } } : {};
  const total = await db.workoutTemplate.count({ where });
  const meta = pageMeta(total, q.page, q.pageSize);
  const rows = await db.workoutTemplate.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    skip: (meta.page - 1) * meta.pageSize,
    take: meta.pageSize,
    select: { id: true, title: true, notes: true, exercises: true, createdById: true, updatedAt: true, createdBy: { select: { name: true } } },
  });
  return { ...meta, items: rows.map((r) => templateView(r, trainerId)) };
}

function parseTemplate(body: unknown, partial = false) {
  try {
    return parseWorkoutBody(body, partial);
  } catch (e) {
    return asInputError(e);
  }
}

export async function createTemplate(db: TenantPrismaClient, trainerId: string | null, body: unknown) {
  const d = parseTemplate(body);
  const t = await db.workoutTemplate.create({
    data: { title: d.title!, notes: d.notes ?? null, exercises: d.exercises as unknown as Prisma.InputJsonValue, createdById: trainerId },
    include: { createdBy: { select: { name: true } } },
  });
  return templateView(t, trainerId);
}

async function myTemplate(db: TenantPrismaClient, trainerId: string | null, id: string) {
  const t = await db.workoutTemplate.findUnique({ where: { id }, select: { createdById: true } });
  if (!t) throw new InputError('Template not found.', 404);
  if (trainerId !== null && t.createdById !== trainerId) throw new InputError('Only the trainer who made this template can change it.', 403, null, 'NOT_OWNER');
}

export async function updateTemplate(db: TenantPrismaClient, trainerId: string | null, id: string, body: unknown) {
  await myTemplate(db, trainerId, id);
  const d = parseTemplate(body, true);
  const t = await db.workoutTemplate.update({
    where: { id },
    data: { title: d.title, notes: d.notes, exercises: d.exercises as unknown as Prisma.InputJsonValue | undefined },
    include: { createdBy: { select: { name: true } } },
  });
  return templateView(t, trainerId);
}

export async function deleteTemplate(db: TenantPrismaClient, trainerId: string | null, id: string) {
  await myTemplate(db, trainerId, id);
  await db.workoutTemplate.delete({ where: { id } });
  return { id };
}

/* ───────── workout logs (plan: workout_logging) ───────── */

async function recentLogs(db: TenantPrismaClient, memberId: string): Promise<TrainerLogDay[]> {
  const since = new Date(`${istDay(new Date(Date.now() - 30 * DAY))}T00:00:00Z`); // WorkoutLog.day is a DATE column
  const rows = await db.workoutLog.findMany({
    where: { memberId, day: { gte: since } },
    orderBy: [{ day: 'desc' }, { createdAt: 'asc' }],
    take: 300,
    select: { day: true, exercise: true, sets: true, reps: true, weight: true, note: true },
  });
  const byDay = new Map<string, TrainerLogDay['items']>();
  for (const r of rows) {
    const k = r.day.toISOString().slice(0, 10);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k)!.push({ exercise: r.exercise, sets: r.sets, reps: r.reps, weight: r.weight, note: r.note });
  }
  return [...byDay.entries()].map(([day, items]) => ({ day, items }));
}

/* ───────── leaderboard (plan: member_leaderboard) ───────── */

/** My members with the most check-in days this month (India calendar). */
export async function myLeaderboard(db: TenantPrismaClient, trainerId: string): Promise<TrainerLeaderRow[]> {
  const from = dayStart(`${istDay(new Date()).slice(0, 7)}-01`);
  const rows = await db.attendance.findMany({
    where: { checkIn: { gte: from }, member: { assignedTrainerId: trainerId } },
    select: { memberId: true, checkIn: true },
  });
  const days = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!days.has(r.memberId)) days.set(r.memberId, new Set());
    days.get(r.memberId)!.add(istDay(r.checkIn));
  }
  const top = [...days.entries()].map(([id, d]) => ({ id, days: d.size })).sort((a, b) => b.days - a.days).slice(0, 5);
  if (!top.length) return [];
  const members = await db.member.findMany({ where: { id: { in: top.map((t) => t.id) } }, select: { id: true, firstName: true, lastName: true, memberCode: true, avatar: true } });
  const byId = new Map(members.map((m) => [m.id, m]));
  return top.filter((t) => byId.has(t.id)).map((t) => {
    const m = byId.get(t.id)!;
    return { id: t.id, name: fullName(m), memberCode: m.memberCode, avatar: m.avatar ?? null, days: t.days };
  });
}
