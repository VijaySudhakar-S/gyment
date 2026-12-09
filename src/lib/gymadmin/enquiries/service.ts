/** Walk-ins / enquiries: people who haven't joined yet. Follow-up dates are IST days. */
import type { Prisma } from '@tenantDB/index';
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { normalizePhone, phoneVariants } from '@/lib/gyms/validate';
import { InputError } from '@/lib/gymadmin/http';
import type { EnquiryAction, EnquiryList, EnquiryPayload, EnquiryRow, EnquiryStatus, EnquiryTab } from '@/types/enquiries';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const OPEN: EnquiryStatus[] = ['NEW', 'FOLLOW_UP'];

function tabWhere(tab: EnquiryTab): Prisma.EnquiryWhereInput {
  const tomorrow = new Date(dayStart(istDay(new Date())).getTime() + DAY);
  if (tab === 'today') return { status: { in: OPEN }, OR: [{ followUpDate: { lt: tomorrow } }, { followUpDate: null, status: 'NEW' }] };
  if (tab === 'joined') return { status: 'JOINED' };
  if (tab === 'lost') return { status: 'LOST' };
  return { status: { in: OPEN } };
}

const day = (v: unknown, field: string) => {
  const s = str(v);
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new InputError('Pick a valid date.', 400, field);
  return dayStart(s);
};

export async function listEnquiries(db: TenantPrismaClient, tab: EnquiryTab, search: string, page = 1, pageSize = 10): Promise<EnquiryList> {
  const s = search.trim();
  const digits = s.replace(/\D/g, '');
  const find: Prisma.EnquiryWhereInput = s ? { OR: [{ name: { contains: s, mode: 'insensitive' } }, ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []), { interest: { contains: s, mode: 'insensitive' } }] } : {};
  const where = { AND: [tabWhere(tab), find] };
  const [rows, total, today, open, joined, lost] = await Promise.all([
    db.enquiry.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    db.enquiry.count({ where }),
    db.enquiry.count({ where: tabWhere('today') }),
    db.enquiry.count({ where: tabWhere('open') }),
    db.enquiry.count({ where: tabWhere('joined') }),
    db.enquiry.count({ where: tabWhere('lost') }),
  ]);
  // flag people who are already members (same mobile)
  const phones = rows.filter((r) => r.status !== 'JOINED').flatMap((r) => phoneVariants(r.phone));
  const members = phones.length ? await db.member.findMany({ where: { phone: { in: phones } }, select: { id: true, phone: true } }) : [];
  const byPhone = new Map(members.map((m) => [m.phone.replace(/\D/g, '').slice(-10), m.id]));
  const items: EnquiryRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    interest: r.interest,
    source: r.source,
    status: r.status as EnquiryStatus,
    followUpDate: r.followUpDate ? istDay(r.followUpDate) : null,
    note: r.note,
    lastContactAt: r.lastContactAt?.toISOString() ?? null,
    memberId: r.memberId,
    createdAt: r.createdAt.toISOString(),
    existingMemberId: r.status === 'JOINED' ? null : byPhone.get(r.phone.slice(-10)) ?? null,
  }));
  return { items, counts: { today, open, joined, lost }, total, page, pageSize };
}

function clean(body: Partial<EnquiryPayload>) {
  const name = str(body.name).replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 80) throw new InputError('Enter their name.', 400, 'name');
  const phone = normalizePhone(body.phone);
  if (!phone) throw new InputError('Enter a valid 10-digit mobile number.', 400, 'phone');
  return {
    name,
    phone,
    interest: str(body.interest).slice(0, 120) || null,
    source: str(body.source).slice(0, 40) || null,
    followUpDate: day(body.followUpDate, 'followUpDate'),
    note: str(body.note).slice(0, 500) || null,
  };
}

export async function createEnquiry(db: TenantPrismaClient, byName: string, body: Partial<EnquiryPayload>) {
  const data = clean(body);
  const member = await db.member.findFirst({ where: { phone: { in: phoneVariants(data.phone) } }, select: { firstName: true, memberCode: true } });
  if (member) throw new InputError(`${member.firstName} (${member.memberCode}) is already a member with this number.`, 409, 'phone');
  const open = await db.enquiry.findFirst({ where: { phone: data.phone, status: { in: OPEN } }, select: { name: true } });
  if (open) throw new InputError(`${open.name} already has an open enquiry with this number.`, 409, 'phone');
  return db.enquiry.create({ data: { ...data, followUpDate: data.followUpDate ?? dayStart(istDay(new Date(Date.now() + DAY))), status: 'NEW', createdByName: byName } });
}

export async function actOnEnquiry(db: TenantPrismaClient, id: string, body: EnquiryAction) {
  const e = await db.enquiry.findUnique({ where: { id } });
  if (!e) throw new InputError('This enquiry was deleted.', 404);
  switch (body?.action) {
    case 'contacted':
      return db.enquiry.update({ where: { id }, data: { status: 'FOLLOW_UP', lastContactAt: new Date(), followUpDate: body.next ? day(body.next, 'next') : null } });
    case 'lost':
      return db.enquiry.update({ where: { id }, data: { status: 'LOST', followUpDate: null } });
    case 'reopen':
      return db.enquiry.update({ where: { id }, data: { status: 'FOLLOW_UP', followUpDate: dayStart(istDay(new Date())) } });
    case 'joined': {
      const m = await db.member.findUnique({ where: { id: str(body.memberId) }, select: { id: true } });
      if (!m) throw new InputError('Member not found.', 400);
      return db.enquiry.update({ where: { id }, data: { status: 'JOINED', memberId: m.id, followUpDate: null } });
    }
    case 'edit':
      return db.enquiry.update({ where: { id }, data: clean(body) });
    default:
      throw new InputError('Unknown action.', 400);
  }
}

export async function deleteEnquiry(db: TenantPrismaClient, id: string) {
  await db.enquiry.deleteMany({ where: { id } });
}
