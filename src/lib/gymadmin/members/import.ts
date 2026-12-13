/**
 * Bulk import of existing members (from the owner's Excel/register).
 * Each row: member + their current/last plan period with what's still due.
 * No payment records are created — past money isn't counted as this month's income.
 */
import { linkMember } from '@/lib/member-app/directory';
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { normalizePhone, phoneVariants } from '@/lib/gyms/validate';
import { getGymEntitlements } from '@/lib/auth/entitlements';
import { limitNumber } from '@/constants/planFeatures';
import { addMonths } from './service';
import type { ImportResponse, ImportResult, ImportRow } from '@/types/memberImport';

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const istToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const day = (v: unknown) => {
  const s = str(v);
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'bad';
  const d = new Date(`${s}T00:00:00+05:30`);
  return Number.isNaN(d.getTime()) ? 'bad' : d;
};
const gender = (v: unknown) => {
  const g = str(v).toLowerCase();
  return g.startsWith('f') || g === 'w' || g === 'woman' ? 'FEMALE' : g.startsWith('o') ? 'OTHER' : 'MALE';
};

async function nextCodeNumber(db: TenantPrismaClient) {
  const last = await db.member.findFirst({ where: { memberCode: { startsWith: 'M' } }, orderBy: { createdAt: 'desc' }, select: { memberCode: true } });
  const total = await db.member.count();
  return Math.max(Number(last?.memberCode.replace(/\D/g, '') || 0), total);
}

/** Validates every row; when `commit` is true, creates the valid ones. */
export async function importMembers(db: TenantPrismaClient, gymId: string, rows: ImportRow[], commit: boolean): Promise<ImportResponse> {
  const [plans, ent, activeCount] = await Promise.all([
    db.membershipPlan.findMany({ select: { id: true, name: true, durationMonths: true, price: true, admissionFee: true } }),
    getGymEntitlements(gymId),
    db.member.count({ where: { status: { not: 'INACTIVE' } } }),
  ]);
  const max = ent ? limitNumber(ent.limits, 'Max Members') : null;
  let room = max == null ? null : Math.max(0, max - activeCount);
  const planById = new Map(plans.map((p) => [p.id, p]));

  // phones already in the gym
  const phones = rows.map((r) => normalizePhone(r.phone)).filter(Boolean) as string[];
  const existing = phones.length ? await db.member.findMany({ where: { phone: { in: phones.flatMap(phoneVariants) } }, select: { phone: true, memberCode: true } }) : [];
  const taken = new Map(existing.map((m) => [m.phone.replace(/\D/g, '').slice(-10), m.memberCode]));
  const seen = new Set<string>();
  const today = new Date(`${istToday()}T00:00:00+05:30`);

  type Ok = { r: ImportRow; data: { firstName: string; lastName: string; phone: string; email: string | null; gender: 'MALE' | 'FEMALE' | 'OTHER'; address: string | null; notes: string | null; joinedDate: Date }; sub: { planId: string; startDate: Date; endDate: Date; total: number; due: number } | null };
  const results: ImportResult[] = [];
  const valid: Ok[] = [];

  for (const r of rows) {
    const fail = (error: string) => results.push({ row: r.row, ok: false, error });
    const name = str(r.name).replace(/\s+/g, ' ');
    if (name.length < 2) { fail('Name is missing'); continue; }
    const phone = normalizePhone(r.phone);
    if (!phone) { fail('Mobile number is not a valid 10-digit number'); continue; }
    if (taken.has(phone)) { fail(`Already a member (${taken.get(phone)})`); continue; }
    if (seen.has(phone)) { fail('Same mobile number appears twice in the file'); continue; }
    const email = str(r.email).toLowerCase();
    if (email && !EMAIL_RE.test(email)) { fail('Email looks wrong'); continue; }
    const joined = day(r.joinDate);
    if (joined === 'bad') { fail('Join date is not a date'); continue; }
    if (joined && joined > today) { fail('Join date is in the future'); continue; }

    let sub: Ok['sub'] = null;
    const planId = str(r.planId);
    if (planId) {
      const plan = planById.get(planId);
      if (!plan) { fail('Plan not found'); continue; }
      const start = day(r.startDate);
      const end = day(r.endDate);
      if (start === 'bad' || end === 'bad') { fail('Plan date is not a date'); continue; }
      const startDate = start ?? (end ? addMonths(end, -plan.durationMonths) : joined ?? today);
      const endDate = end ?? addMonths(startDate, plan.durationMonths);
      if (endDate <= startDate) { fail('Plan end date is before the start date'); continue; }
      const total = Number(plan.price);
      const due = Number(str(r.due).replace(/[,₹\s]/g, '') || 0);
      if (!Number.isFinite(due) || due < 0) { fail('Due amount is not a number'); continue; }
      if (due > total) { fail(`Due (₹${due}) is more than the plan price (₹${total})`); continue; }
      sub = { planId, startDate, endDate, total, due: Math.round(due * 100) / 100 };
    }

    if (room !== null) {
      if (room <= 0) { fail(`Your plan allows ${max} active members — limit reached`); continue; }
      room--;
    }
    seen.add(phone);
    const [firstName, ...rest] = name.split(' ');
    valid.push({
      r,
      data: { firstName, lastName: rest.join(' '), phone, email: email || null, gender: gender(r.gender) as 'MALE' | 'FEMALE' | 'OTHER', address: str(r.address).slice(0, 300) || null, notes: str(r.notes).slice(0, 1000) || null, joinedDate: (joined as Date | null) ?? sub?.startDate ?? today },
      sub,
    });
  }

  const linked: { id: string; phone: string }[] = [];
  if (commit && valid.length) {
    let n = await nextCodeNumber(db);
    for (const v of valid) {
      let done = false;
      for (let attempt = 0; attempt < 5 && !done; attempt++) {
        n += 1;
        const memberCode = `M${String(n).padStart(4, '0')}`;
        try {
          await db.$transaction(async (tx) => {
            const m = await tx.member.create({ data: { ...v.data, memberCode, status: 'ACTIVE' } });
            if (v.sub) {
              await tx.subscription.create({
                data: {
                  memberId: m.id,
                  planId: v.sub.planId,
                  startDate: v.sub.startDate,
                  endDate: v.sub.endDate,
                  status: v.sub.endDate > new Date() ? 'ACTIVE' : 'EXPIRED',
                  totalAmount: v.sub.total,
                  paidAmount: Math.round((v.sub.total - v.sub.due) * 100) / 100,
                  balanceAmount: v.sub.due,
                },
              });
            }
            await tx.memberActivity.create({ data: { memberId: m.id, type: 'IMPORT', text: 'Added from a spreadsheet import' } });
            return m;
          }).then((m) => linked.push({ id: m.id, phone: m.phone }));
          results.push({ row: v.r.row, ok: true, memberCode });
          done = true;
        } catch (e) {
          const err = e as { code?: string; meta?: { target?: unknown } };
          if (err.code === 'P2002' && String(err.meta?.target ?? '').includes('memberCode')) continue;
          results.push({ row: v.r.row, ok: false, error: err.code === 'P2002' ? 'Mobile number already used' : 'Could not save this row' });
          done = true;
        }
      }
    }
  } else {
    for (const v of valid) results.push({ row: v.r.row, ok: true });
  }

  // member app directory (outside the transactions, never blocks the import)
  for (const l of linked) await linkMember(gymId, l.id, l.phone);

  results.sort((a, b) => a.row - b.row);
  const created = results.filter((x) => x.ok).length;
  return { results, created: commit ? created : 0, failed: results.length - created, roomLeft: room };
}
