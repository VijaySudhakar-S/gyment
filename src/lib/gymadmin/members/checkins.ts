/** Member check-in log for one month: calendar days, month summary and a 6-month trend. All days are India calendar days. */
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { InputError } from '@/lib/gymadmin/http';
import type { CheckInMonth } from '@/types/memberships';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const istHour = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(d));
const monthStart = (m: string) => new Date(`${m}-01T00:00:00+05:30`);
const shift = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const label = (m: string, short = false) => monthStart(m).toLocaleDateString('en-IN', { month: short ? 'short' : 'long', ...(short ? {} : { year: 'numeric' }), timeZone: 'Asia/Kolkata' });
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function validMonth(v: unknown): string {
  const now = istDay(new Date()).slice(0, 7);
  const m = String(v ?? '').trim();
  if (!m) return now;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new InputError('Pick a valid month.', 400, 'month');
  return m > now ? now : m;
}

export async function checkInMonth(db: TenantPrismaClient, memberId: string, month: string): Promise<CheckInMonth> {
  const member = await db.member.findUnique({ where: { id: memberId }, select: { joinedDate: true } });
  if (!member) throw new InputError('Member not found.', 404);

  const from = monthStart(month);
  const to = monthStart(shift(month, 1));
  const trendFrom = monthStart(shift(month, -5));
  const [rows, trendRows, first] = await Promise.all([
    db.attendance.findMany({ where: { memberId, checkIn: { gte: from, lt: to } }, orderBy: { checkIn: 'asc' }, select: { checkIn: true, method: true } }),
    db.attendance.findMany({ where: { memberId, checkIn: { gte: trendFrom, lt: to } }, select: { checkIn: true } }),
    db.attendance.findFirst({ where: { memberId }, orderBy: { checkIn: 'asc' }, select: { checkIn: true } }),
  ]);

  // one entry per day (first check-in of the day)
  const byDay = new Map<string, { at: Date; method: string }>();
  for (const r of rows) {
    const k = istDay(r.checkIn);
    if (!byDay.has(k)) byDay.set(k, { at: r.checkIn, method: r.method });
  }
  const days = [...byDay.entries()].map(([day, v]) => ({ day, at: v.at.toISOString(), method: (v.method === 'QR_CODE' ? 'QR_CODE' : 'MANUAL') as 'QR_CODE' | 'MANUAL' }));

  // longest run of back-to-back days inside the month
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of days) {
    const t = new Date(`${d.day}T12:00:00+05:30`).getTime();
    run = prev !== null && t - prev === DAY ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = t;
  }

  const hours = days.map((d) => istHour(new Date(d.at)));
  const avgHour = hours.length ? Math.round(hours.reduce((a, b) => a + b, 0) / hours.length) : null;
  const part = avgHour === null ? null : avgHour < 12 ? 'Mornings' : avgHour < 17 ? 'Afternoons' : 'Evenings';
  const h12 = avgHour === null ? '' : `${avgHour % 12 || 12} ${avgHour < 12 ? 'am' : 'pm'}`;

  const wd = new Array(7).fill(0) as number[];
  for (const d of days) wd[new Date(`${d.day}T12:00:00+05:30`).getUTCDay()]++;
  const best = Math.max(...wd);

  const todayKey = istDay(new Date());
  const thisMonth = todayKey.slice(0, 7);
  const inMonth = Math.round((to.getTime() - from.getTime()) / DAY);
  const daysSoFar = month === thisMonth ? Number(todayKey.slice(8, 10)) : inMonth;

  const trendDays = new Map<string, Set<string>>();
  for (const r of trendRows) {
    const k = istDay(r.checkIn);
    const m = k.slice(0, 7);
    if (!trendDays.has(m)) trendDays.set(m, new Set());
    trendDays.get(m)!.add(k);
  }
  const trend = Array.from({ length: 6 }, (_, i) => {
    const m = shift(month, i - 5);
    return { month: m, label: label(m, true), days: trendDays.get(m)?.size ?? 0 };
  });

  const joined = istDay(member.joinedDate).slice(0, 7);
  const firstSeen = first ? istDay(first.checkIn).slice(0, 7) : joined;
  return {
    month,
    label: label(month),
    firstMonth: firstSeen < joined ? firstSeen : joined,
    days,
    summary: {
      daysCame: days.length,
      daysSoFar,
      qr: days.filter((d) => d.method === 'QR_CODE').length,
      frontDesk: days.filter((d) => d.method === 'MANUAL').length,
      longestStreak: longest,
      usualTime: part ? `${part} · around ${h12}` : null,
      busiestDay: best > 0 ? WEEKDAY[wd.indexOf(best)] : null,
    },
    trend,
  };
}
