/**
 * Owner dashboard: today at a glance, what needs doing, and this week's visits.
 * Reuses the payments, check-in and analytics services so numbers match those pages.
 */
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { paymentSummary, monthStart } from '@/lib/gymadmin/payments/service';
import { todayBoard } from '@/lib/gymadmin/checkin/service';
import { attentionNow } from '@/lib/gymadmin/analytics/service';
import { monthBounds, profitBetween, thisMonth } from '@/lib/gymadmin/expenses/service';
import type { GymDashboard } from '@/types/gymDashboard';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const LIVE = { status: { not: 'CANCELLED' as const } };

export async function gymDashboard(db: TenantPrismaClient, opts: { payments: boolean; checkin: boolean; owner: boolean }): Promise<GymDashboard> {
  const now = new Date();
  const today = dayStart(istDay(now));
  const weekFrom = new Date(today.getTime() - 6 * DAY);
  const mb = monthBounds(thisMonth());
  const [pay, board, attention, active, total, newMembers, weekRows, profit, followUps] = await Promise.all([
    opts.payments ? paymentSummary(db) : Promise.resolve(null),
    todayBoard(db),
    attentionNow(db),
    db.member.count({ where: { status: { not: 'INACTIVE' }, subscriptions: { some: { ...LIVE, startDate: { lte: now }, endDate: { gt: now } } } } }),
    db.member.count(),
    db.member.count({ where: { createdAt: { gte: monthStart(now) } } }),
    db.attendance.findMany({ where: { checkIn: { gte: weekFrom } }, select: { checkIn: true } }),
    opts.owner && opts.payments ? profitBetween(db, mb.from, mb.to).catch(() => null) : Promise.resolve(null),
    Promise.resolve().then(() => db.enquiry.count({ where: { status: { in: ['NEW', 'FOLLOW_UP'] }, followUpDate: { lt: new Date(today.getTime() + DAY) } } })).catch(() => 0),
  ]);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekFrom.getTime() + i * DAY + 12 * 3600_000);
    return { date: istDay(d), label: new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }).format(d), count: 0 };
  });
  for (const r of weekRows) {
    const w = week.find((x) => x.date === istDay(r.checkIn));
    if (w) w.count++;
  }
  return {
    money: opts.payments,
    today: {
      collected: pay?.today.amount ?? 0,
      payments: pay?.today.count ?? 0,
      byMethod: pay?.today.byMethod ?? { CASH: 0, UPI: 0, CARD: 0, BANK_TRANSFER: 0 },
      checkins: board.stats.total,
      yesterday: board.stats.yesterday,
      busiestHour: board.stats.busiestHour,
      recent: board.items.slice(0, 6).map((i) => ({ id: i.id, memberId: i.memberId, name: i.name, at: i.at, method: i.method })),
    },
    month: { collected: pay?.month.amount ?? 0, lastMonthSoFar: pay?.month.lastMonthSoFar ?? 0, newMembers, label: new Intl.DateTimeFormat('en-IN', { month: 'long', timeZone: 'Asia/Kolkata' }).format(now) },
    profit,
    followUps,
    members: { active, endingSoon: attention.endingSoon.total, total },
    dues: { amount: pay?.dues.amount ?? attention.owes.amount, members: pay?.dues.members ?? attention.owes.total },
    week,
    attention: opts.payments ? attention : { ...attention, owes: { total: 0, amount: 0, people: [] } },
  };
}
