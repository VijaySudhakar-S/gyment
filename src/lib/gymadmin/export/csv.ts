/**
 * "Download my data" — plain CSV (opens in Excel / Google Sheets). Owner only.
 * Streams in pages of 1000 so a big gym doesn't load everything into memory at once.
 */
import type { TenantPrismaClient } from '@/lib/db/prisma';

export type ExportKind = 'members' | 'payments' | 'checkins';
export const EXPORT_KINDS: ExportKind[] = ['members', 'payments', 'checkins'];

const PAGE = 1000;
const day = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d) : '');
const time = (d: Date) => new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(d);

/** Quote a cell; also blocks spreadsheet formula injection (=, +, -, @ at the start). */
export function cell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const line = (cells: unknown[]) => cells.map(cell).join(',') + '\r\n';

export async function* exportRows(db: TenantPrismaClient, kind: ExportKind): AsyncGenerator<string> {
  yield '﻿'; // BOM so Excel reads Tamil / ₹ correctly
  if (kind === 'members') {
    yield line(['Member code', 'Name', 'Mobile', 'Email', 'Gender', 'Status', 'Plan', 'Plan start', 'Plan end', 'Due (₹)', 'Trainer', 'Joined']);
    for (let skip = 0; ; skip += PAGE) {
      const rows = await db.member.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: PAGE,
        select: {
          memberCode: true, firstName: true, lastName: true, phone: true, email: true, gender: true, status: true, joinedDate: true,
          assignedTrainer: { select: { name: true } },
          subscriptions: { orderBy: { endDate: 'desc' }, take: 1, select: { startDate: true, endDate: true, balanceAmount: true, plan: { select: { name: true } } } },
        },
      });
      for (const m of rows) {
        const s = m.subscriptions[0];
        yield line([m.memberCode, `${m.firstName} ${m.lastName}`.trim(), m.phone, m.email, m.gender, m.status, s?.plan.name, day(s?.startDate), day(s?.endDate), s ? Number(s.balanceAmount) : '', m.assignedTrainer?.name, day(m.joinedDate)]);
      }
      if (rows.length < PAGE) break;
    }
  } else if (kind === 'payments') {
    yield line(['Date', 'Invoice', 'Member code', 'Member', 'Amount (₹)', 'Method', 'Status', 'Reference', 'Notes']);
    for (let skip = 0; ; skip += PAGE) {
      const rows = await db.payment.findMany({
        orderBy: { paymentDate: 'asc' },
        skip,
        take: PAGE,
        select: { paymentDate: true, invoiceNumber: true, amount: true, paymentMethod: true, status: true, transactionRef: true, notes: true, member: { select: { memberCode: true, firstName: true, lastName: true } } },
      });
      for (const p of rows) {
        yield line([day(p.paymentDate), p.invoiceNumber, p.member.memberCode, `${p.member.firstName} ${p.member.lastName}`.trim(), Number(p.amount), p.paymentMethod, p.status, p.transactionRef, p.notes]);
      }
      if (rows.length < PAGE) break;
    }
  } else {
    // last 12 months of visits
    const from = new Date(Date.now() - 366 * 86_400_000);
    yield line(['Date', 'Time', 'Member code', 'Member', 'How']);
    for (let skip = 0; ; skip += PAGE) {
      const rows = await db.attendance.findMany({
        where: { checkIn: { gte: from } },
        orderBy: { checkIn: 'asc' },
        skip,
        take: PAGE,
        select: { checkIn: true, method: true, member: { select: { memberCode: true, firstName: true, lastName: true } } },
      });
      for (const a of rows) {
        yield line([day(a.checkIn), time(a.checkIn), a.member.memberCode, `${a.member.firstName} ${a.member.lastName}`.trim(), a.method === 'QR_CODE' ? 'QR' : 'Desk']);
      }
      if (rows.length < PAGE) break;
    }
  }
}
