/**
 * Front-desk check-in: find a member and see at a glance whether they can come in,
 * today's live list, and active members who have stopped coming.
 * "Today" is the India calendar day.
 */
import type { Prisma } from '@tenantDB/index';
import type { TenantPrismaClient } from '@/lib/db/prisma';
import type { CheckInBoard, CheckInCandidate, MissingMember } from '@/types/checkin';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const istHour = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(d)) % 24;
const nice = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const name = (m: { firstName: string; lastName: string }) => `${m.firstName} ${m.lastName}`.trim();
const LIVE = { status: { not: 'CANCELLED' as const } };

/**
 * Kept cheap because it runs on every keystroke:
 *  - the shape of the text picks the columns (digits → mobile/code, "M12" → code, words → names)
 *  - only the fields the row needs are read, and at most 8 members
 */
function searchWhere(text: string): Prisma.MemberWhereInput | null {
  const digits = text.replace(/[\s+-]/g, '');
  if (/^\d+$/.test(digits)) {
    if (digits.length < 3) return null;
    const local = digits.length > 10 ? digits.slice(-10) : digits; // +91 / 0 prefixes
    return { OR: [{ phone: { contains: local } }, { memberCode: { endsWith: digits } }] };
  }
  if (/^m\d{1,6}$/i.test(text)) return { memberCode: { startsWith: text.toUpperCase() } };
  const tokens = text.split(/\s+/).filter((t) => t.length >= 2).slice(0, 3);
  if (!tokens.length) return null;
  return {
    AND: tokens.map((t) => ({
      OR: [{ firstName: { startsWith: t, mode: 'insensitive' as const } }, { lastName: { startsWith: t, mode: 'insensitive' as const } }, ...(t.length >= 3 ? [{ firstName: { contains: t, mode: 'insensitive' as const } }] : [])],
    })),
  };
}

export async function searchForCheckIn(db: TenantPrismaClient, q: string): Promise<CheckInCandidate[]> {
  const text = q.trim().slice(0, 60);
  const where = text ? searchWhere(text) : null;
  if (!where) return [];
  const now = new Date();
  const today = dayStart(istDay(now));
  const members = await db.member.findMany({
    where,
    take: 8,
    orderBy: [{ status: 'asc' }, { firstName: 'asc' }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      memberCode: true,
      phone: true,
      status: true,
      subscriptions: {
        where: { ...LIVE, endDate: { gt: new Date(now.getTime() - 60 * DAY) } },
        orderBy: { endDate: 'desc' },
        take: 4,
        select: { startDate: true, endDate: true, balanceAmount: true, plan: { select: { name: true } } },
      },
      freezes: { where: { startDate: { lte: today }, endDate: { gte: today } }, take: 1, select: { endDate: true } },
      attendances: { where: { checkIn: { gte: today } }, take: 1, select: { checkIn: true } },
    },
  });

  return members.map((m) => {
    const running = m.subscriptions.find((s) => s.startDate <= now && s.endDate > now) ?? null;
    const upcoming = [...m.subscriptions].reverse().find((s) => s.startDate > now) ?? null;
    const latest = m.subscriptions[0] ?? null;
    const dues = m.subscriptions.reduce((a, s) => a + Number(s.balanceAmount), 0);
    const inAt = m.attendances[0]?.checkIn ?? null;
    let reason: string | null = null;
    if (m.status === 'INACTIVE') reason = 'Marked inactive';
    else if (m.freezes[0]) reason = `Frozen until ${nice(m.freezes[0].endDate)}`;
    else if (!running) reason = upcoming ? `Plan starts ${nice(upcoming.startDate)}` : latest ? `Plan ended ${nice(latest.endDate)}` : 'No plan';
    const shown = running ?? upcoming ?? latest;
    return {
      id: m.id,
      name: name(m),
      memberCode: m.memberCode,
      phone: m.phone,
      plan: shown?.plan.name ?? null,
      endDate: shown ? shown.endDate.toISOString() : null,
      daysLeft: running ? Math.ceil((running.endDate.getTime() - now.getTime()) / DAY) : null,
      dues: Math.round(dues * 100) / 100,
      state: inAt ? 'in' : reason ? 'blocked' : 'ready',
      reason,
      checkedInAt: inAt?.toISOString() ?? null,
    };
  });
}

export async function todayBoard(db: TenantPrismaClient): Promise<CheckInBoard> {
  const now = new Date();
  const key = istDay(now);
  const today = dayStart(key);
  const yStart = new Date(today.getTime() - DAY);
  const [rows, yesterday] = await Promise.all([
    db.attendance.findMany({
      where: { checkIn: { gte: today } },
      orderBy: { checkIn: 'desc' },
      take: 500,
      include: {
        member: {
          select: {
            firstName: true,
            lastName: true,
            memberCode: true,
            subscriptions: { where: { ...LIVE, startDate: { lte: now }, endDate: { gt: now } }, take: 1, select: { endDate: true, balanceAmount: true, plan: { select: { name: true } } } },
          },
        },
      },
    }),
    db.attendance.count({ where: { checkIn: { gte: yStart, lt: new Date(yStart.getTime() + (now.getTime() - today.getTime())) } } }),
  ]);
  const hours = Array.from({ length: 24 }, (_, i) => ({ hour: i, count: 0 }));
  for (const r of rows) {
    const h = hours.find((x) => x.hour === istHour(r.checkIn));
    if (h) h.count++;
  }
  const peak = hours.reduce((a, b) => (b.count > a.count ? b : a), { hour: -1, count: 0 });
  const fmtH = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;
  return {
    date: key,
    items: rows.map((r) => {
      const s = r.member.subscriptions[0];
      return {
        id: r.id,
        memberId: r.memberId,
        name: name(r.member),
        memberCode: r.member.memberCode,
        plan: s?.plan.name ?? null,
        at: r.checkIn.toISOString(),
        method: r.method as 'QR_CODE' | 'MANUAL',
        dues: s ? Number(s.balanceAmount) : 0,
        endingSoon: !!s && s.endDate.getTime() - now.getTime() <= 7 * DAY,
      };
    }),
    stats: {
      total: rows.length,
      qr: rows.filter((r) => r.method === 'QR_CODE').length,
      desk: rows.filter((r) => r.method !== 'QR_CODE').length,
      yesterday,
      busiestHour: peak.count > 0 ? `${fmtH(peak.hour)} – ${fmtH(peak.hour + 1)}` : null,
    },
    hours,
  };
}

/** Members with a running plan who haven't come in for `days` or more. */
export async function missingMembers(db: TenantPrismaClient, days: number): Promise<MissingMember[]> {
  const now = new Date();
  const cutoff = new Date(dayStart(istDay(now)).getTime() - (days - 1) * DAY);
  const rows = await db.member.findMany({
    where: {
      status: { not: 'INACTIVE' },
      subscriptions: { some: { ...LIVE, startDate: { lte: now }, endDate: { gt: now } } },
      attendances: { none: { checkIn: { gte: cutoff } } },
      freezes: { none: { startDate: { lte: now }, endDate: { gte: dayStart(istDay(now)) } } },
    },
    take: 100,
    include: {
      attendances: { orderBy: { checkIn: 'desc' }, take: 1, select: { checkIn: true } },
      subscriptions: { where: { ...LIVE, startDate: { lte: now }, endDate: { gt: now } }, take: 1, select: { plan: { select: { name: true } } } },
    },
  });
  return rows
    .map((m) => {
      const last = m.attendances[0]?.checkIn ?? null;
      return {
        id: m.id,
        name: name(m),
        memberCode: m.memberCode,
        phone: m.phone,
        plan: m.subscriptions[0]?.plan.name ?? null,
        lastVisit: last?.toISOString() ?? null,
        daysAway: last ? Math.floor((now.getTime() - last.getTime()) / DAY) : null,
      };
    })
    .sort((a, b) => (b.daysAway ?? 9999) - (a.daysAway ?? 9999));
}
