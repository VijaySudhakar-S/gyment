/** Super admin: partner applications, dealers, gym links, payouts and program settings. */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { adminDB } from '@/lib/db/prisma';
import { DealerError } from './auth';
import { getDealerSettings, payingGymsCount } from './commission';
import { cleanCode, fyStart, levelFor } from './rules';
import { dealerTotals, toCommissionRow, toGymRow, toPayoutRow } from './service';
import type { AdminDealerDetail, AdminDealerRow, DealerSettings, DealerStatusT, PayoutDue } from '@/types/dealer';

const n = (v: unknown) => Math.round(Number(v ?? 0) * 100) / 100;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const STATUSES: DealerStatusT[] = ['PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED'];

const audit = (action: string, details: string, entityId: string, actor: string | null, gymId?: string) =>
  adminDB.auditLog.create({ data: { type: 'UPDATE', action, details, entityType: 'Dealer', entityId, gymId: gymId ?? null, actorAdminId: actor } }).catch(() => undefined);

export async function listDealers(q: { status?: unknown; search?: unknown; page?: unknown }) {
  const status = STATUSES.includes(q.status as DealerStatusT) ? (q.status as DealerStatusT) : undefined;
  const search = text(q.search, 60);
  const page = Math.max(1, Number(q.page) || 1);
  const take = 25;
  const where = {
    ...(status ? { status } : {}),
    ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' as const } }, { phone: { contains: search } }, { code: { contains: search.toUpperCase() } }, { city: { contains: search, mode: 'insensitive' as const } }] } : {}),
  };
  const [rows, total, counts, s] = await Promise.all([
    adminDB.dealer.findMany({ where, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], skip: (page - 1) * take, take, include: { _count: { select: { gyms: true } } } }),
    adminDB.dealer.count({ where }),
    adminDB.dealer.groupBy({ by: ['status'], _count: { _all: true } }),
    getDealerSettings(),
  ]);
  const ids = rows.map((r) => r.id);
  const sums = ids.length
    ? await adminDB.dealerCommission.groupBy({ by: ['dealerId', 'status'], where: { dealerId: { in: ids } }, _sum: { amount: true } })
    : [];
  const items: AdminDealerRow[] = await Promise.all(
    rows.map(async (d) => {
      const paying = await payingGymsCount(d.id);
      const mine = sums.filter((x) => x.dealerId === d.id);
      const sum = (st: string) => n(mine.find((x) => x.status === st)?._sum.amount);
      return {
        id: d.id, code: d.code, name: d.name, phone: d.phone, city: d.city, status: d.status,
        gyms: d._count.gyms, payingGyms: paying, level: levelFor(paying, s).label,
        earned: sum('PENDING') + sum('READY') + sum('PAID'), ready: sum('READY'), createdAt: d.createdAt.toISOString(),
      };
    }),
  );
  return {
    items,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / take)),
    counts: Object.fromEntries(STATUSES.map((st) => [st, counts.find((c) => c.status === st)?._count._all ?? 0])) as Record<DealerStatusT, number>,
  };
}

export async function dealerDetail(id: string): Promise<AdminDealerDetail> {
  const d = await adminDB.dealer.findUnique({ where: { id }, include: { _count: { select: { gyms: true } } } });
  if (!d) throw new DealerError('Partner not found.', 404);
  const [s, paying, totals, links, earned, commissions, payouts] = await Promise.all([
    getDealerSettings(),
    payingGymsCount(id),
    dealerTotals(id),
    adminDB.dealerGym.findMany({
      where: { dealerId: id },
      orderBy: { linkedAt: 'desc' },
      select: {
        gymId: true, linkedAt: true,
        gym: { select: { name: true, city: true, ownerName: true, ownerPhone: true, status: true, subscriptions: { orderBy: { startDate: 'desc' }, take: 1, select: { status: true, renewalDate: true, paymentStatus: true, plan: { select: { name: true } } } } } },
      },
    }),
    adminDB.dealerCommission.groupBy({ by: ['gymId'], where: { dealerId: id, status: { not: 'REVERSED' } }, _sum: { amount: true } }),
    adminDB.dealerCommission.findMany({ where: { dealerId: id }, orderBy: { createdAt: 'desc' }, take: 50, include: { gym: { select: { name: true } } } }),
    adminDB.dealerPayout.findMany({ where: { dealerId: id }, orderBy: { paidAt: 'desc' }, take: 50, include: { _count: { select: { commissions: true } } } }),
  ]);
  const byGym = new Map(earned.map((e) => [e.gymId, n(e._sum.amount)]));
  return {
    id: d.id, code: d.code, name: d.name, phone: d.phone, city: d.city, status: d.status,
    gyms: d._count.gyms, payingGyms: paying, level: levelFor(paying, s).label,
    earned: totals.pending + totals.ready + totals.paid, ready: totals.ready, createdAt: d.createdAt.toISOString(),
    email: d.email, area: d.area, about: d.about, upiId: d.upiId, pan: d.pan, rejectReason: d.rejectReason, termsAcceptedAt: d.termsAcceptedAt?.toISOString() ?? null, termsVersion: d.termsVersion ?? null,
    approvedAt: d.approvedAt?.toISOString() ?? null, lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
    gymsList: links.map((l) => toGymRow(l, byGym.get(l.gymId) ?? 0)),
    commissions: commissions.map(toCommissionRow),
    payouts: payouts.map(toPayoutRow),
    totals,
  };
}

/** approve | reject | suspend | resume */
export async function setDealerStatus(id: string, action: unknown, reason: unknown, actor: string | null) {
  const d = await adminDB.dealer.findUnique({ where: { id }, select: { status: true, name: true } });
  if (!d) throw new DealerError('Partner not found.', 404);
  const why = text(reason, 200);
  let data: { status: DealerStatusT; approvedAt?: Date; rejectReason?: string | null };
  if (action === 'approve' || action === 'resume') {
    if (d.status === 'ACTIVE') throw new DealerError('Already active.', 409);
    data = { status: 'ACTIVE', ...(d.status === 'PENDING' || d.status === 'REJECTED' ? { approvedAt: new Date(), rejectReason: null } : {}) };
  } else if (action === 'reject') {
    if (d.status !== 'PENDING') throw new DealerError('Only applications can be rejected.', 409);
    data = { status: 'REJECTED', rejectReason: why || null };
  } else if (action === 'suspend') {
    if (d.status !== 'ACTIVE') throw new DealerError('Only active partners can be paused.', 409);
    if (!why) throw new DealerError('Write a reason so you remember later.', 400, 'reason');
    data = { status: 'SUSPENDED', rejectReason: why };
  } else throw new DealerError('Unknown action.', 400);
  await adminDB.dealer.update({ where: { id }, data });
  await audit(`Partner ${String(action)}: ${d.name}`, why || '—', id, actor);
  return { status: data.status };
}

/** Forgot PIN: make a new random 6-digit PIN (shown once to the admin to send on WhatsApp). */
export async function resetDealerPin(id: string, actor: string | null) {
  const d = await adminDB.dealer.findUnique({ where: { id }, select: { name: true } });
  if (!d) throw new DealerError('Partner not found.', 404);
  let pin = '';
  do pin = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  while (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin));
  await adminDB.dealer.update({ where: { id }, data: { pinHash: await bcrypt.hash(pin, 10), failedCount: 0, lockedUntil: null } });
  await audit(`Partner PIN reset: ${d.name}`, 'New PIN sent by admin', id, actor);
  return { pin };
}

/** Super admin can link a gym to a dealer (or change / remove the link). */
export async function linkGymToDealer(gymId: string, rawCode: unknown, actor: string | null) {
  const gym = await adminDB.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true } });
  if (!gym) throw new DealerError('Gym not found.', 404);
  const code = cleanCode(rawCode);
  if (!code) {
    await adminDB.dealerGym.deleteMany({ where: { gymId } });
    await audit(`Partner link removed: ${gym.name}`, 'No partner', gymId, actor, gymId);
    return { dealer: null };
  }
  const d = await adminDB.dealer.findUnique({ where: { code }, select: { id: true, name: true, code: true, status: true } });
  if (!d || d.status !== 'ACTIVE') throw new DealerError('No active partner with this code.', 404, 'code');
  await adminDB.dealerGym.upsert({ where: { gymId }, update: { dealerId: d.id }, create: { gymId, dealerId: d.id } });
  await audit(`Gym linked to partner: ${gym.name}`, `${d.name} (${d.code}) · only payments from now earn commission`, gymId, actor, gymId);
  return { dealer: { id: d.id, name: d.name, code: d.code } };
}

export async function gymDealer(gymId: string) {
  const l = await adminDB.dealerGym.findUnique({ where: { gymId }, select: { linkedAt: true, dealer: { select: { id: true, name: true, code: true, phone: true } } } });
  return l ? { ...l.dealer, linkedAt: l.linkedAt.toISOString() } : null;
}

/* ───────── payouts ───────── */

export async function payoutsDue(): Promise<{ items: PayoutDue[]; minPayout: number }> {
  const s = await getDealerSettings();
  const sums = await adminDB.dealerCommission.groupBy({ by: ['dealerId'], where: { status: 'READY', payoutId: null }, _sum: { amount: true }, _count: { _all: true } });
  const due = sums.filter((x) => n(x._sum.amount) >= s.minPayout);
  if (!due.length) return { items: [], minPayout: s.minPayout };
  const ids = due.map((x) => x.dealerId);
  const [dealers, paidFy] = await Promise.all([
    adminDB.dealer.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, phone: true, code: true, upiId: true, pan: true } }),
    adminDB.dealerPayout.groupBy({ by: ['dealerId'], where: { dealerId: { in: ids }, paidAt: { gte: fyStart() } }, _sum: { amount: true } }),
  ]);
  const items = due
    .map((x) => {
      const d = dealers.find((y) => y.id === x.dealerId)!;
      return {
        dealerId: d.id, name: d.name, phone: d.phone, code: d.code, upiId: d.upiId, pan: d.pan,
        amount: n(x._sum.amount), count: x._count._all,
        paidThisYear: n(paidFy.find((p) => p.dealerId === d.id)?._sum.amount),
      };
    })
    .sort((a, b) => b.amount - a.amount);
  return { items, minPayout: s.minPayout };
}

/** You sent the money (UPI from your phone) → record it and mark the commissions paid. */
export async function markPaid(dealerId: string, body: Record<string, unknown>, actor: string | null) {
  const reference = text(body.reference, 60);
  if (reference.length < 4) throw new DealerError('Enter the UPI / bank reference number.', 400, 'reference');
  const tds = Math.max(0, Math.round(Number(body.tds || 0) * 100) / 100);
  const method = ['UPI', 'BANK', 'CASH'].includes(String(body.method)) ? String(body.method) : 'UPI';
  const paidAt = typeof body.paidAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.paidAt) ? new Date(`${body.paidAt}T12:00:00+05:30`) : new Date();
  if (paidAt.getTime() > Date.now() + 60_000) throw new DealerError('The paid date can’t be in the future.', 400, 'paidAt');

  return adminDB.$transaction(async (tx) => {
    const d = await tx.dealer.findUnique({ where: { id: dealerId }, select: { name: true, upiId: true } });
    if (!d) throw new DealerError('Partner not found.', 404);
    const rows = await tx.dealerCommission.findMany({ where: { dealerId, status: 'READY', payoutId: null }, select: { id: true, amount: true } });
    const amount = n(rows.reduce((a, r) => a + Number(r.amount), 0));
    if (!rows.length || amount <= 0) throw new DealerError('Nothing is ready to pay for this partner.', 409);
    if (tds > amount) throw new DealerError('TDS can’t be more than the amount.', 400, 'tds');
    const payout = await tx.dealerPayout.create({
      data: { dealerId, amount, tds, net: n(amount - tds), method, reference, upiId: d.upiId, note: text(body.note, 200) || null, paidAt, createdById: actor },
    });
    // only the rows read above (anything that became ready meanwhile waits for next time)
    const upd = await tx.dealerCommission.updateMany({ where: { id: { in: rows.map((r) => r.id) }, status: 'READY', payoutId: null }, data: { status: 'PAID', payoutId: payout.id } });
    if (upd.count !== rows.length) throw new DealerError('Payouts changed while saving. Please try again.', 409);
    await tx.auditLog.create({
      data: { type: 'UPDATE', action: `Partner paid: ₹${n(amount - tds).toLocaleString('en-IN')}`, details: `${d.name} · ${method} ${reference}${tds ? ` · TDS ₹${tds}` : ''}`, entityType: 'DealerPayout', entityId: payout.id, actorAdminId: actor },
    });
    return { id: payout.id, amount, tds, net: n(amount - tds) };
  });
}

/* ───────── settings ───────── */

export async function saveDealerSettings(body: Record<string, unknown>, actor: string | null): Promise<DealerSettings> {
  const int = (k: string, min: number, max: number, label: string) => {
    const v = Number(body[k]);
    if (!Number.isInteger(v) || v < min || v > max) throw new DealerError(`${label} must be ${min}–${max}.`, 400, k);
    return v;
  };
  const rate1 = int('rate1', 0, 90, 'Starter %');
  const rate2 = int('rate2', 0, 90, 'Silver %');
  const rate3 = int('rate3', 0, 90, 'Gold %');
  const tier2Gyms = int('tier2Gyms', 1, 10000, 'Gyms for Silver');
  const tier3Gyms = int('tier3Gyms', 2, 10000, 'Gyms for Gold');
  if (tier3Gyms <= tier2Gyms) throw new DealerError('Gold needs more gyms than Silver.', 400, 'tier3Gyms');
  let demoGymId: string | null = typeof body.demoGymId === 'string' && body.demoGymId ? body.demoGymId : null;
  if (demoGymId && !(await adminDB.gym.findUnique({ where: { id: demoGymId }, select: { id: true } }))) demoGymId = null;
  const data = {
    dealerEnabled: body.enabled !== false,
    dealerRate1: rate1, dealerRate2: rate2, dealerRate3: rate3, dealerTier2Gyms: tier2Gyms, dealerTier3Gyms: tier3Gyms,
    dealerBonus: int('bonus', 0, 100000, 'Bonus'),
    dealerHoldDays: int('holdDays', 0, 90, 'Waiting days'),
    dealerMinPayout: int('minPayout', 0, 100000, 'Minimum payout'),
    dealerMonths: int('months', 0, 120, 'Months'),
    demoGymId,
  };
  await adminDB.platformConfig.upsert({ where: { key: 'platform' }, update: data, create: { key: 'platform', ...data }, select: { key: true } });
  await adminDB.auditLog.create({ data: { type: 'UPDATE', action: 'Partner program settings changed', details: `${rate1}/${rate2}/${rate3}% · bonus ₹${data.dealerBonus}`, entityType: 'PlatformConfig', entityId: 'platform', actorAdminId: actor } }).catch(() => undefined);
  return getDealerSettings();
}

/** Gyms to pick as the demo gym. */
export const demoGymChoices = () => adminDB.gym.findMany({ where: { status: { in: ['ACTIVE', 'TRIAL'] } }, select: { id: true, name: true, city: true }, orderBy: { name: 'asc' }, take: 300 });
