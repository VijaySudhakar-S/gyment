/** Dealer app data. Every query is scoped to the signed-in dealer. */
import { adminDB } from '@/lib/db/prisma';
import { generateLoginToken } from '@/lib/auth/jwt';
import config from '@/lib/config';
import { normalizePhone } from '@/lib/gyms/validate';
import { DealerError } from './auth';
import { seedDemoExtras } from './demo';
import { getDealerSettings, payingGymsCount } from './commission';
import { levelFor } from './rules';
import type {
  DealerCommissionRow,
  DealerGymRow,
  DealerGymState,
  DealerHome,
  DealerLeadRow,
  DealerLeadStatusT,
  DealerPayoutRow,
  DealerProfile,
} from '@/types/dealer';

const DAY = 86_400_000;
const n = (v: unknown) => Math.round(Number(v ?? 0) * 100) / 100;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export const dealerLink = (code: string) => `${config.client.webHost.replace(/\/$/, '')}/signup?ref=${encodeURIComponent(code)}`;

const gymSelect = {
  gymId: true,
  linkedAt: true,
  gym: {
    select: {
      name: true, city: true, ownerName: true, ownerPhone: true, status: true,
      subscriptions: { orderBy: { startDate: 'desc' as const }, take: 1, select: { status: true, renewalDate: true, paymentStatus: true, plan: { select: { name: true } } } },
    },
  },
};
type LinkRow = { gymId: string; linkedAt: Date; gym: { name: string; city: string | null; ownerName: string | null; ownerPhone: string | null; status: string; subscriptions: { status: string; renewalDate: Date; paymentStatus: string; plan: { name: string } }[] } };

function gymState(g: LinkRow['gym']): DealerGymState {
  const s = g.subscriptions[0];
  if (g.status === 'SUSPENDED') return 'suspended';
  if (!s || s.status === 'EXPIRED' || s.status === 'CANCELLED' || g.status === 'INACTIVE') return 'expired';
  if (s.status === 'TRIAL') return 'trial';
  if (s.status === 'PAST_DUE' || s.paymentStatus === 'PENDING' || s.paymentStatus === 'PARTIAL') return 'due';
  return 'active';
}

export function toGymRow(l: LinkRow, earned: number): DealerGymRow {
  const s = l.gym.subscriptions[0];
  const state = gymState(l.gym);
  return {
    gymId: l.gymId,
    name: l.gym.name,
    city: l.gym.city,
    ownerName: l.gym.ownerName,
    ownerPhone: l.gym.ownerPhone,
    state,
    planName: s?.plan.name ?? null,
    endsOn: s ? s.renewalDate.toISOString() : null,
    linkedAt: l.linkedAt.toISOString(),
    earned,
    paying: state === 'active' || state === 'due',
  };
}

/** Earned per gym (everything except reversed). */
async function earnedByGym(dealerId: string) {
  const rows = await adminDB.dealerCommission.groupBy({ by: ['gymId'], where: { dealerId, status: { not: 'REVERSED' } }, _sum: { amount: true } });
  return new Map(rows.map((r) => [r.gymId, n(r._sum.amount)]));
}

export const toCommissionRow = (c: { id: string; kind: string; baseAmount: unknown; rate: number | null; amount: unknown; status: string; readyOn: Date; createdAt: Date; gym: { name: string } }): DealerCommissionRow => ({
  id: c.id,
  gymName: c.gym.name,
  kind: c.kind as DealerCommissionRow['kind'],
  baseAmount: n(c.baseAmount),
  rate: c.rate,
  amount: n(c.amount),
  status: c.status as DealerCommissionRow['status'],
  readyOn: c.readyOn.toISOString(),
  createdAt: c.createdAt.toISOString(),
});

export async function dealerTotals(dealerId: string) {
  const rows = await adminDB.dealerCommission.groupBy({ by: ['status'], where: { dealerId }, _sum: { amount: true } });
  const by = (s: string) => n(rows.find((r) => r.status === s)?._sum.amount);
  return { pending: by('PENDING'), ready: by('READY'), paid: by('PAID') };
}

export async function dealerHome(dealerId: string): Promise<DealerHome> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [d, s, links, earned, totals, thisMonth, recent, paying] = await Promise.all([
    adminDB.dealer.findUniqueOrThrow({ where: { id: dealerId }, select: { name: true, code: true, upiId: true } }),
    getDealerSettings(),
    adminDB.dealerGym.findMany({ where: { dealerId }, select: gymSelect, orderBy: { linkedAt: 'desc' } }),
    earnedByGym(dealerId),
    dealerTotals(dealerId),
    adminDB.dealerCommission.aggregate({ where: { dealerId, status: { not: 'REVERSED' }, createdAt: { gte: monthStart } }, _sum: { amount: true } }),
    adminDB.dealerCommission.findMany({ where: { dealerId }, orderBy: { createdAt: 'desc' }, take: 6, include: { gym: { select: { name: true } } } }),
    payingGymsCount(dealerId),
  ]);
  const rows = (links as LinkRow[]).map((l) => toGymRow(l, earned.get(l.gymId) ?? 0));
  const attention = rows.filter((r) => r.state === 'due' || (r.state === 'trial' && r.endsOn && new Date(r.endsOn).getTime() - now.getTime() <= 3 * DAY));
  return {
    name: d.name,
    code: d.code,
    link: dealerLink(d.code),
    level: levelFor(paying, s),
    payingGyms: paying,
    totals: { ...totals, thisMonth: n(thisMonth._sum.amount) },
    minPayout: s.minPayout,
    holdDays: s.holdDays,
    bonus: s.bonus,
    counts: { gyms: rows.length, trial: rows.filter((r) => r.state === 'trial').length, active: rows.filter((r) => r.state === 'active').length, due: rows.filter((r) => r.state === 'due').length },
    attention: attention.slice(0, 5),
    recent: recent.map(toCommissionRow),
    hasUpi: Boolean(d.upiId),
    demo: Boolean(s.demoGymId),
  };
}

export async function dealerGyms(dealerId: string): Promise<DealerGymRow[]> {
  const [links, earned] = await Promise.all([
    adminDB.dealerGym.findMany({ where: { dealerId }, select: gymSelect, orderBy: { linkedAt: 'desc' }, take: 500 }),
    earnedByGym(dealerId),
  ]);
  return (links as LinkRow[]).map((l) => toGymRow(l, earned.get(l.gymId) ?? 0));
}

export async function dealerEarnings(dealerId: string, cursor?: string) {
  const take = 30;
  const rows = await adminDB.dealerCommission.findMany({
    where: { dealerId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: take + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { gym: { select: { name: true } } },
  });
  return { items: rows.slice(0, take).map(toCommissionRow), nextCursor: rows.length > take ? rows[take - 1].id : null };
}

export const toPayoutRow = (p: { id: string; amount: unknown; tds: unknown; net: unknown; method: string; reference: string; paidAt: Date; _count: { commissions: number } }): DealerPayoutRow => ({
  id: p.id,
  amount: n(p.amount),
  tds: n(p.tds),
  net: n(p.net),
  method: p.method,
  reference: p.reference,
  paidAt: p.paidAt.toISOString(),
  count: p._count.commissions,
});

export async function dealerPayouts(dealerId: string): Promise<DealerPayoutRow[]> {
  const rows = await adminDB.dealerPayout.findMany({ where: { dealerId }, orderBy: { paidAt: 'desc' }, take: 100, include: { _count: { select: { commissions: true } } } });
  return rows.map(toPayoutRow);
}

export async function dealerProfile(dealerId: string): Promise<DealerProfile> {
  const d = await adminDB.dealer.findUniqueOrThrow({ where: { id: dealerId } });
  return { name: d.name, phone: d.phone, email: d.email, city: d.city, area: d.area, upiId: d.upiId, pan: d.pan, code: d.code, joinedOn: (d.approvedAt ?? d.createdAt).toISOString() };
}

const UPI = /^[\w.-]{2,}@[a-zA-Z][a-zA-Z0-9.]{1,}$/;
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/;
export async function updateDealerProfile(dealerId: string, body: Record<string, unknown>) {
  const data: { email?: string | null; area?: string | null; upiId?: string | null; pan?: string | null } = {};
  if (body.email !== undefined) {
    const e = text(body.email, 120).toLowerCase();
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw new DealerError('Enter a valid email or leave it empty.', 400, 'email');
    data.email = e || null;
  }
  if (body.area !== undefined) data.area = text(body.area, 80) || null;
  if (body.upiId !== undefined) {
    const u = text(body.upiId, 60).replace(/\s/g, '');
    if (u && !UPI.test(u)) throw new DealerError('Enter a valid UPI ID, like name@okaxis.', 400, 'upiId');
    data.upiId = u || null;
  }
  if (body.pan !== undefined) {
    const p = text(body.pan, 10).toUpperCase();
    if (p && !PAN.test(p)) throw new DealerError('Enter a valid PAN, like ABCDE1234F.', 400, 'pan');
    data.pan = p || null;
  }
  await adminDB.dealer.update({ where: { id: dealerId }, data });
  return dealerProfile(dealerId);
}

/* ───────── leads (dealer's own notes) ───────── */

const LEAD_STATUS: DealerLeadStatusT[] = ['VISITED', 'FOLLOW_UP', 'SIGNED_UP', 'NOT_INTERESTED'];
const toLead = (l: { id: string; gymName: string; ownerName: string | null; phone: string | null; area: string | null; status: string; note: string | null; followUpOn: Date | null; updatedAt: Date }): DealerLeadRow => ({
  id: l.id, gymName: l.gymName, ownerName: l.ownerName, phone: l.phone, area: l.area,
  status: l.status as DealerLeadStatusT, note: l.note, followUpOn: l.followUpOn ? l.followUpOn.toISOString() : null, updatedAt: l.updatedAt.toISOString(),
});

export async function dealerLeads(dealerId: string) {
  const rows = await adminDB.dealerLead.findMany({ where: { dealerId }, orderBy: [{ followUpOn: { sort: 'asc', nulls: 'last' } }, { updatedAt: 'desc' }], take: 300 });
  return rows.map(toLead);
}

function cleanLead(body: Record<string, unknown>) {
  const gymName = text(body.gymName, 120);
  if (gymName.length < 2) throw new DealerError('Enter the gym’s name.', 400, 'gymName');
  const status = LEAD_STATUS.includes(body.status as DealerLeadStatusT) ? (body.status as DealerLeadStatusT) : 'VISITED';
  const rawPhone = text(body.phone, 20);
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !phone) throw new DealerError('Enter a valid 10-digit mobile number or leave it empty.', 400, 'phone');
  const f = typeof body.followUpOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.followUpOn) ? new Date(`${body.followUpOn}T09:00:00+05:30`) : null;
  return { gymName, ownerName: text(body.ownerName, 80) || null, phone, area: text(body.area, 80) || null, status, note: text(body.note, 1000) || null, followUpOn: f };
}

export async function saveLead(dealerId: string, body: Record<string, unknown>, id?: string) {
  const data = cleanLead(body);
  if (id) {
    const r = await adminDB.dealerLead.updateMany({ where: { id, dealerId }, data });
    if (!r.count) throw new DealerError('Lead not found.', 404);
    return toLead(await adminDB.dealerLead.findUniqueOrThrow({ where: { id } }));
  }
  if ((await adminDB.dealerLead.count({ where: { dealerId } })) >= 1000) throw new DealerError('You have too many leads. Remove old ones first.', 400);
  return toLead(await adminDB.dealerLead.create({ data: { dealerId, ...data } }));
}

export async function deleteLead(dealerId: string, id: string) {
  const r = await adminDB.dealerLead.deleteMany({ where: { id, dealerId } });
  if (!r.count) throw new DealerError('Lead not found.', 404);
  return { id };
}

/* ───────── demo gym (read-only owner view) ───────── */

export async function demoSession() {
  const s = await getDealerSettings();
  if (!s.demoGymId) throw new DealerError('The demo isn’t set up yet. Please ask the Gyment team.', 404, null, 'NO_DEMO');
  const owner = await adminDB.gymUser.findFirst({
    where: { gymId: s.demoGymId, role: 'GYM_ADMIN', status: 'ACTIVE', user: { status: 'ACTIVE' } },
    orderBy: { isPrimary: 'desc' },
    select: { user: { select: { id: true, email: true, name: true, phone: true } }, gym: { select: { id: true, name: true, code: true, status: true } } },
  });
  if (!owner || owner.gym.status === 'SUSPENDED' || owner.gym.status === 'INACTIVE') throw new DealerError('The demo gym isn’t available right now.', 404, null, 'NO_DEMO');
  // safety: the demo login must belong to the demo gym only, so no real gym can be seen through it
  const otherGyms = await adminDB.gymUser.count({ where: { userId: owner.user.id, gymId: { not: owner.gym.id }, status: 'ACTIVE' } });
  if (otherGyms > 0) throw new DealerError('The demo isn’t set up correctly yet. Please ask the Gyment team.', 409, null, 'NO_DEMO');
  // demo gyms made by the button get the full sample set (older ones are filled now)
  const g = await adminDB.gym.findUnique({ where: { id: owner.gym.id }, select: { schemaName: true, meta: true } });
  if (g && (g.meta as { demo?: boolean } | null)?.demo) await seedDemoExtras(g.schemaName).catch((e) => console.error('Demo extras:', e));
  // demo: true → the gym API refuses every change (see withGymAuth)
  const t = generateLoginToken({ id: owner.user.id, email: owner.user.email, name: owner.user.name, domain: owner.gym.id, role: 'GYM_ADMIN', demo: true });
  return {
    token: t.token,
    refreshtoken: t.refreshtoken,
    user: { id: owner.user.id, email: owner.user.email, name: owner.user.name, phone: owner.user.phone, role: 'GYM_ADMIN', gymId: owner.gym.id, gymName: owner.gym.name, gymCode: owner.gym.code, status: 'ACTIVE', demo: true },
  };
}
