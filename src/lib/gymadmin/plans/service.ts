/**
 * Membership plans (tenant schema).
 * - durations are whole months (the schema stores months)
 * - a plan that any subscription has used can't be deleted — only disabled — so history stays intact
 * - editing price/duration only affects future sign-ups and renewals
 */
import type { TenantPrismaClient } from '@/lib/db/prisma';
import type { MembershipPlanItem, PlanCounts, PlanList, PlanListQuery, PlanOption, PlanPayload } from '@/types/memberships';
import { InputError, pageMeta } from '@/lib/gymadmin/http';

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function money(v: unknown, field: string, max: number, required = true) {
  if ((v === undefined || v === null || v === '') && !required) return 0;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max || Math.round(n * 100) !== n * 100) throw new InputError(`Enter a valid amount (0 – ₹${max.toLocaleString('en-IN')}).`, 400, field);
  return n;
}

export function cleanPlan(body: Partial<PlanPayload>, partial = false) {
  const out: Record<string, unknown> = {};
  if (!partial || body.name !== undefined) {
    const name = str(body.name).replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 60) throw new InputError('Enter a plan name (2–60 characters).', 400, 'name');
    out.name = name;
  }
  if (!partial || body.durationMonths !== undefined) {
    const m = Number(body.durationMonths);
    if (!Number.isInteger(m) || m < 1 || m > 36) throw new InputError('Duration must be 1–36 months.', 400, 'durationMonths');
    out.durationMonths = m;
  }
  if (!partial || body.price !== undefined) out.price = money(body.price, 'price', 1_000_000);
  if (!partial || body.admissionFee !== undefined) out.admissionFee = money(body.admissionFee, 'admissionFee', 100_000, false);
  if (body.description !== undefined) out.description = str(body.description).slice(0, 300) || null;
  if (body.features !== undefined) {
    if (!Array.isArray(body.features)) throw new InputError('Features must be a list.', 400, 'features');
    const f = [...new Set(body.features.map((x) => str(x).slice(0, 60)).filter(Boolean))];
    if (f.length > 12) throw new InputError('Add up to 12 features.', 400, 'features');
    out.features = f;
  }
  if (body.isActive !== undefined) out.isActive = !!body.isActive;
  return out;
}

type Row = Awaited<ReturnType<TenantPrismaClient['membershipPlan']['findFirst']>>;

async function decorate(db: TenantPrismaClient, rows: NonNullable<Row>[]): Promise<MembershipPlanItem[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const now = new Date();
  const [active, used] = await Promise.all([
    db.subscription.groupBy({ by: ['planId'], where: { planId: { in: ids }, status: 'ACTIVE', endDate: { gte: now } }, _count: { _all: true } }),
    db.subscription.groupBy({ by: ['planId'], where: { planId: { in: ids } }, _count: { _all: true } }),
  ]);
  const a = new Map(active.map((g) => [g.planId, g._count._all]));
  const u = new Map(used.map((g) => [g.planId, g._count._all]));
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    durationMonths: p.durationMonths,
    price: Number(p.price),
    admissionFee: Number(p.admissionFee ?? 0),
    features: Array.isArray(p.features) ? (p.features as string[]) : [],
    isActive: p.isActive,
    activeMembers: a.get(p.id) ?? 0,
    inUse: (u.get(p.id) ?? 0) > 0,
    createdAt: p.createdAt.toISOString(),
  }));
}

export async function listPlans(db: TenantPrismaClient, q: Required<Pick<PlanListQuery, 'status'>> & { search: string; page: number; pageSize: number }): Promise<PlanList> {
  const where = {
    ...(q.status !== 'all' ? { isActive: q.status === 'active' } : {}),
    ...(q.search ? { OR: [{ name: { contains: q.search, mode: 'insensitive' as const } }, { description: { contains: q.search, mode: 'insensitive' as const } }] } : {}),
  };
  const [total, grouped] = await Promise.all([db.membershipPlan.count({ where }), db.membershipPlan.groupBy({ by: ['isActive'], _count: { _all: true } })]);
  const meta = pageMeta(total, q.page, q.pageSize);
  const rows = await db.membershipPlan.findMany({ where, orderBy: [{ isActive: 'desc' }, { durationMonths: 'asc' }, { price: 'asc' }], skip: (meta.page - 1) * meta.pageSize, take: meta.pageSize });
  const counts: PlanCounts = { all: 0, active: 0, disabled: 0 };
  for (const g of grouped) {
    counts.all += g._count._all;
    if (g.isActive) counts.active += g._count._all;
    else counts.disabled += g._count._all;
  }
  return { items: await decorate(db, rows), counts, ...meta };
}

export async function planOptions(db: TenantPrismaClient): Promise<PlanOption[]> {
  const rows = await db.membershipPlan.findMany({ where: { isActive: true }, orderBy: [{ durationMonths: 'asc' }, { price: 'asc' }], take: 100, select: { id: true, name: true, durationMonths: true, price: true, admissionFee: true } });
  return rows.map((p) => ({ id: p.id, name: p.name, durationMonths: p.durationMonths, price: Number(p.price), admissionFee: Number(p.admissionFee ?? 0) }));
}

async function assertNameFree(db: TenantPrismaClient, name: string, exceptId?: string) {
  const clash = await db.membershipPlan.findFirst({ where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
  if (clash) throw new InputError('You already have a plan with this name.', 409, 'name');
}

async function load(db: TenantPrismaClient, id: string) {
  const p = await db.membershipPlan.findUnique({ where: { id } });
  if (!p) throw new InputError('Plan not found.', 404);
  return p;
}

export async function getPlan(db: TenantPrismaClient, id: string) {
  return (await decorate(db, [await load(db, id)]))[0];
}

export async function createPlan(db: TenantPrismaClient, body: Partial<PlanPayload>) {
  const data = cleanPlan(body) as { name: string; durationMonths: number; price: number; admissionFee: number; description?: string | null; features?: string[]; isActive?: boolean };
  await assertNameFree(db, data.name);
  const p = await db.membershipPlan.create({ data: { ...data, features: data.features ?? [], isActive: data.isActive ?? true } });
  return (await decorate(db, [p]))[0];
}

export async function updatePlan(db: TenantPrismaClient, id: string, body: Partial<PlanPayload>) {
  await load(db, id);
  const data = cleanPlan(body, true);
  if (typeof data.name === 'string') await assertNameFree(db, data.name, id);
  const p = await db.membershipPlan.update({ where: { id }, data });
  return (await decorate(db, [p]))[0];
}

/** Delete only if never used; otherwise ask to disable instead. */
export async function removePlan(db: TenantPrismaClient, id: string) {
  const p = await load(db, id);
  const used = await db.subscription.count({ where: { planId: id } });
  if (used > 0) throw new InputError(`“${p.name}” has been used by ${used} membership${used === 1 ? '' : 's'}, so it can’t be deleted. Disable it instead — existing members keep it.`, 409, null, 'PLAN_IN_USE');
  await db.membershipPlan.delete({ where: { id } });
  return { id, name: p.name };
}
