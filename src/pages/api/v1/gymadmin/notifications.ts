/** GET /api/v1/gymadmin/notifications — bell list: plans ending soon (per the gym's reminder rule) and today's payments. Real data only. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { getRules } from '@/lib/gymadmin/settings/service';
import { ok, sendTeamError } from '@/lib/gymadmin/http';
import { can } from '@/lib/gymadmin/permissions';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  if (req.user!.role === 'TRAINER') return res.status(403).json({ status: false, code: 'NOT_ALLOWED', message: 'Trainers use the trainer app.' });
  try {
    const db = req.db!;
    const now = new Date();
    const today = new Date(`${istDay(now)}T00:00:00+05:30`);
    const rules = await getRules(db);
    const until = new Date(today.getTime() + (rules.reminderDays + 1) * DAY);
    const tomorrow = new Date(today.getTime() + DAY);
    const [ending, paid, calls] = await Promise.all([
      db.subscription.findMany({
        where: { status: { not: 'CANCELLED' }, startDate: { lte: now }, endDate: { gt: now, lte: until }, member: { status: { not: 'INACTIVE' }, subscriptions: { none: { status: { not: 'CANCELLED' }, endDate: { gt: until } } } } },
        take: 8,
        orderBy: { endDate: 'asc' },
        select: { id: true, memberId: true, endDate: true, plan: { select: { name: true } }, member: { select: { firstName: true, lastName: true } } },
      }),
      !(await can(req, 'payments.view_all')) ? Promise.resolve([] as never[]) : db.payment.findMany({
        where: { status: 'COMPLETED', paymentDate: { gte: today } },
        take: 8,
        orderBy: { paymentDate: 'desc' },
        select: { id: true, memberId: true, amount: true, paymentMethod: true, paymentDate: true, member: { select: { firstName: true, lastName: true } } },
      }),
      Promise.resolve().then(() => db.enquiry.findMany({ where: { status: { in: ['NEW', 'FOLLOW_UP'] }, followUpDate: { lt: tomorrow } }, take: 5, orderBy: { followUpDate: 'asc' }, select: { id: true, name: true, interest: true, followUpDate: true } })).catch(() => []),
    ]);
    const method: Record<string, string> = { CASH: 'cash', UPI: 'UPI', CARD: 'card', BANK_TRANSFER: 'bank transfer' };
    const items = [
      ...calls.map((c) => ({ id: `enq-${c.id}`, type: 'ENQUIRY', memberId: '', href: '/enquiries', title: `Call ${c.name} back`, description: c.interest ? `Enquired about ${c.interest.toLowerCase()}` : 'Follow up on their enquiry', at: c.followUpDate?.toISOString() ?? '' })),
      ...ending.map((s) => {
        const d = Math.max(0, Math.ceil((s.endDate.getTime() - now.getTime()) / DAY));
        return { id: `end-${s.id}`, type: 'EXPIRY', memberId: s.memberId, title: `${s.member.firstName}’s plan ends ${d <= 1 ? (d === 0 ? 'today' : 'tomorrow') : `in ${d} days`}`, description: `${s.plan.name} · remind them to renew`, at: s.endDate.toISOString() };
      }),
      ...paid.map((p) => ({ id: `pay-${p.id}`, type: 'PAYMENT', memberId: p.memberId, title: `₹${Number(p.amount).toLocaleString('en-IN')} received`, description: `${p.member.firstName} ${p.member.lastName}`.trim() + ` · ${method[p.paymentMethod] ?? p.paymentMethod}`, at: p.paymentDate.toISOString() })),
    ];
    return ok(res, items);
  } catch (e) {
    return sendTeamError(res, e, 'Could not load notifications.');
  }
}

export default withGymAuth(handler);
