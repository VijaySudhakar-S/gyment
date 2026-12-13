/**
 * Partner program extras: edit a partner (admin), payout CSV for accounts / TDS,
 * payout slip (statement) and the partner vs direct revenue report.
 */
import { adminDB } from '@/lib/db/prisma';
import { normalizePhone } from '@/lib/gyms/validate';
import { DealerError } from './auth';
import type { DealerPartnerReport, DealerPayoutSlip } from '@/types/dealer';

const n = (v: unknown) => Math.round(Number(v ?? 0) * 100) / 100;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const UPI = /^[\w.-]{2,}@[a-zA-Z][a-zA-Z0-9.]{1,}$/;
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const istDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);

/* ───────── edit (super admin) ───────── */

export async function updateDealerByAdmin(id: string, body: Record<string, unknown>, actor: string | null) {
  const d = await adminDB.dealer.findUnique({ where: { id }, select: { id: true, name: true, phone: true } });
  if (!d) throw new DealerError('Partner not found.', 404);
  const name = text(body.name, 80);
  if (name.length < 3) throw new DealerError('Enter the full name.', 400, 'name');
  const phone = normalizePhone(body.phone);
  if (!phone) throw new DealerError('Enter a valid 10-digit mobile number.', 400, 'phone');
  if (phone !== d.phone && (await adminDB.dealer.findUnique({ where: { phone }, select: { id: true } }))) throw new DealerError('Another partner already uses this mobile number.', 409, 'phone');
  const city = text(body.city, 60);
  if (city.length < 2) throw new DealerError('Enter the city.', 400, 'city');
  const email = text(body.email, 120).toLowerCase();
  if (email && !EMAIL.test(email)) throw new DealerError('Enter a valid email or leave it empty.', 400, 'email');
  const upiId = text(body.upiId, 60).replace(/\s/g, '');
  if (upiId && !UPI.test(upiId)) throw new DealerError('Enter a valid UPI ID, like name@okaxis.', 400, 'upiId');
  const pan = text(body.pan, 10).toUpperCase();
  if (pan && !PAN.test(pan)) throw new DealerError('Enter a valid PAN, like ABCDE1234F.', 400, 'pan');
  await adminDB.dealer.update({ where: { id }, data: { name, phone, city, area: text(body.area, 80) || null, email: email || null, upiId: upiId || null, pan: pan || null } });
  await adminDB.auditLog.create({ data: { type: 'UPDATE', action: `Partner details edited: ${name}`, details: phone !== d.phone ? `Mobile changed ${d.phone} → ${phone} (logs in with the new one)` : 'Details updated', entityType: 'Dealer', entityId: id, actorAdminId: actor } }).catch(() => undefined);
  return { ok: true };
}

/* ───────── payouts CSV (accounts / TDS) ───────── */

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  // stop spreadsheet formulas, quote when needed
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function payoutsCsv(q: { from?: unknown; to?: unknown }) {
  const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const from = day(q.from);
  const to = day(q.to);
  const rows = await adminDB.dealerPayout.findMany({
    where: { paidAt: { ...(from ? { gte: new Date(`${from}T00:00:00+05:30`) } : {}), ...(to ? { lte: new Date(`${to}T23:59:59+05:30`) } : {}) } },
    orderBy: { paidAt: 'asc' },
    take: 10000,
    include: { dealer: { select: { name: true, code: true, phone: true, pan: true } }, _count: { select: { commissions: true } } },
  });
  const head = ['Paid on', 'Partner', 'Partner code', 'Mobile', 'PAN', 'UPI ID', 'Commission (₹)', 'TDS (₹)', 'Paid (₹)', 'Method', 'Reference', 'Items', 'Note'];
  const lines = rows.map((p) => [istDate(p.paidAt), p.dealer.name, p.dealer.code, p.dealer.phone, p.dealer.pan ?? '', p.upiId ?? '', n(p.amount), n(p.tds), n(p.net), p.method, p.reference, p._count.commissions, p.note ?? ''].map(csvCell).join(','));
  const total = rows.reduce((a, p) => ({ amount: a.amount + n(p.amount), tds: a.tds + n(p.tds), net: a.net + n(p.net) }), { amount: 0, tds: 0, net: 0 });
  lines.push(['Total', '', '', '', '', '', n(total.amount), n(total.tds), n(total.net), '', '', '', ''].map(csvCell).join(','));
  // BOM so Excel opens ₹ and Tamil names correctly
  return { filename: `partner-payouts${from ? `-${from}` : ''}${to ? `-to-${to}` : ''}.csv`, body: '﻿' + [head.join(','), ...lines].join('\r\n') };
}

/* ───────── payout slip ───────── */

/** dealerId = the partner asking (their own slips only); null = super admin. */
export async function payoutSlip(payoutId: string, dealerId: string | null): Promise<DealerPayoutSlip> {
  const p = await adminDB.dealerPayout.findUnique({
    where: { id: payoutId },
    include: {
      dealer: { select: { id: true, name: true, code: true, phone: true, pan: true, city: true } },
      commissions: { orderBy: { createdAt: 'asc' }, select: { id: true, kind: true, baseAmount: true, rate: true, amount: true, createdAt: true, reversedReason: true, gym: { select: { name: true } } } },
    },
  });
  if (!p || (dealerId && p.dealerId !== dealerId)) throw new DealerError('Payout not found.', 404);
  const cfg = await adminDB.platformConfig.findUnique({ where: { key: 'platform' }, select: { platformName: true, supportEmail: true, supportPhone: true } });
  return {
    id: p.id,
    slipNo: `PS-${istDate(p.paidAt).replace(/-/g, '')}-${p.id.slice(0, 6).toUpperCase()}`,
    paidAt: p.paidAt.toISOString(),
    method: p.method,
    reference: p.reference,
    upiId: p.upiId,
    amount: n(p.amount),
    tds: n(p.tds),
    net: n(p.net),
    note: p.note,
    partner: { name: p.dealer.name, code: p.dealer.code, phone: p.dealer.phone, pan: p.dealer.pan, city: p.dealer.city },
    company: { name: cfg?.platformName ?? 'Gyment', email: cfg?.supportEmail ?? null, phone: cfg?.supportPhone ?? null },
    lines: p.commissions.map((c) => ({
      gymName: c.gym.name,
      what: Number(c.amount) < 0 ? 'Taken back (refund)' : c.kind === 'BONUS' ? 'First-payment bonus' : `${c.rate}% commission`,
      date: c.createdAt.toISOString(),
      base: n(c.baseAmount),
      amount: n(c.amount),
    })),
  };
}

/* ───────── report ───────── */

export async function partnerReport(): Promise<DealerPartnerReport> {
  const since = new Date();
  since.setMonth(since.getMonth() - 11, 1);
  since.setHours(0, 0, 0, 0);
  const [links, payments, gymsAll, commissions, dealers, cfg] = await Promise.all([
    adminDB.dealerGym.findMany({ select: { gymId: true, dealerId: true } }),
    adminDB.subscriptionPayment.findMany({ where: { status: 'CAPTURED', paidAt: { gte: since } }, select: { gymId: true, amount: true, paidAt: true } }),
    adminDB.gym.count(),
    adminDB.dealerCommission.groupBy({ by: ['dealerId'], where: { status: { not: 'REVERSED' } }, _sum: { amount: true } }),
    adminDB.dealer.findMany({ where: { status: 'ACTIVE' }, select: { id: true, name: true, code: true, city: true } }),
    adminDB.platformConfig.findUnique({ where: { key: 'platform' }, select: { demoGymId: true } }),
  ]);
  // the demo gym is not a customer
  const gymsTotal = gymsAll - (cfg?.demoGymId ? 1 : 0);
  const byGym = new Map(links.map((l) => [l.gymId, l.dealerId]));
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(since);
    d.setMonth(since.getMonth() + i);
    return istDate(d).slice(0, 7);
  });
  const series = months.map((m) => ({ month: m, partner: 0, direct: 0 }));
  const revByDealer = new Map<string, number>();
  let partner = 0;
  let direct = 0;
  for (const p of payments) {
    const amt = n(p.amount);
    const dealer = byGym.get(p.gymId);
    const row = series.find((s) => s.month === istDate(p.paidAt).slice(0, 7));
    if (dealer) {
      partner += amt;
      revByDealer.set(dealer, (revByDealer.get(dealer) ?? 0) + amt);
      if (row) row.partner += amt;
    } else {
      direct += amt;
      if (row) row.direct += amt;
    }
  }
  const gymCount = new Map<string, number>();
  for (const l of links) gymCount.set(l.dealerId, (gymCount.get(l.dealerId) ?? 0) + 1);
  const earned = new Map(commissions.map((c) => [c.dealerId, n(c._sum.amount)]));
  const top = dealers
    .map((d) => ({ id: d.id, name: d.name, code: d.code, city: d.city, gyms: gymCount.get(d.id) ?? 0, revenue: n(revByDealer.get(d.id)), commission: earned.get(d.id) ?? 0 }))
    .sort((a, b) => b.revenue - a.revenue || b.gyms - a.gyms)
    .slice(0, 10);
  const totalCommission = [...earned.values()].reduce((a, b) => a + b, 0);
  return {
    months: series.map((s) => ({ ...s, partner: n(s.partner), direct: n(s.direct) })),
    revenue: { partner: n(partner), direct: n(direct) },
    gyms: { partner: links.length, direct: Math.max(0, gymsTotal - links.length) },
    commission: n(totalCommission),
    top,
  };
}
