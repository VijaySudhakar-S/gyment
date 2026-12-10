/**
 * Expenses (money out) and profit (money in − money out) for a gym, by IST month.
 * "Money in" = completed member payments, the same number the Payments page shows.
 */
import type { TenantPrismaClient } from '@/lib/db/prisma';
import { InputError, pageMeta } from '@/lib/gymadmin/http';
import { EXPENSE_CATEGORIES, EXPENSE_METHODS, type ExpenseMonth, type ExpensePayload, type ExpenseRow, type ProfitPoint } from '@/types/expenses';

const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const dayStart = (s: string) => new Date(`${s}T00:00:00+05:30`);
const r2 = (n: number) => Math.round(n * 100) / 100;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** First instant of an IST month (YYYY-MM), and of the next one. */
export function monthBounds(month: string) {
  const [y, m] = month.split('-').map(Number);
  const from = dayStart(`${y}-${String(m).padStart(2, '0')}-01`);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const to = dayStart(`${ny}-${String(nm).padStart(2, '0')}-01`);
  return { from, to };
}
export const thisMonth = () => istDay(new Date()).slice(0, 7);
export const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const monthLabel = (month: string, short = false) => {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: short ? 'short' : 'long', year: short ? '2-digit' : 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 15)));
};
export const validMonth = (v: unknown) => (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : thisMonth());

/** Money in / out / profit between two instants. */
export async function profitBetween(db: TenantPrismaClient, from: Date, to: Date) {
  const [pin, pout] = await Promise.all([
    db.payment.aggregate({ where: { status: 'COMPLETED', paymentDate: { gte: from, lt: to } }, _sum: { amount: true } }),
    db.expense.aggregate({ where: { date: { gte: from, lt: to } }, _sum: { amount: true } }),
  ]);
  const moneyIn = r2(Number(pin._sum.amount ?? 0));
  const moneyOut = r2(Number(pout._sum.amount ?? 0));
  return { moneyIn, moneyOut, profit: r2(moneyIn - moneyOut) };
}

/** Last `n` months of profit, oldest first (for Analytics). */
export async function profitTrend(db: TenantPrismaClient, n = 6): Promise<ProfitPoint[]> {
  const now = thisMonth();
  const months = Array.from({ length: n }, (_, i) => shiftMonth(now, i - (n - 1)));
  return Promise.all(
    months.map(async (m) => {
      const { from, to } = monthBounds(m);
      return { label: monthLabel(m, true), ...(await profitBetween(db, from, to)) };
    }),
  );
}

const row = (e: { id: string; category: string; amount: unknown; date: Date; paidTo: string | null; method: string; note: string | null }): ExpenseRow => ({
  id: e.id,
  category: e.category,
  amount: r2(Number(e.amount)),
  date: istDay(e.date),
  paidTo: e.paidTo,
  method: e.method,
  note: e.note,
});

export async function expenseMonth(db: TenantPrismaClient, month: string, q: { page: number; pageSize: number }): Promise<ExpenseMonth> {
  const { from, to } = monthBounds(month);
  const prev = shiftMonth(month, -1);
  const pb = monthBounds(prev);
  const where = { date: { gte: from, lt: to } };
  const [total, cats, cur, last] = await Promise.all([
    db.expense.count({ where }),
    db.expense.groupBy({ by: ['category'], where, _sum: { amount: true } }),
    profitBetween(db, from, to),
    profitBetween(db, pb.from, pb.to),
  ]);
  const meta = pageMeta(total, q.page, q.pageSize);
  const items = await db.expense.findMany({
    where,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    skip: (meta.page - 1) * meta.pageSize,
    take: meta.pageSize,
    select: { id: true, category: true, amount: true, date: true, paidTo: true, method: true, note: true },
  });
  return {
    month,
    label: monthLabel(month),
    ...meta,
    items: items.map(row),
    byCategory: cats.map((c) => ({ category: c.category, amount: r2(Number(c._sum.amount ?? 0)) })).sort((a, b) => b.amount - a.amount),
    ...cur,
    last: { label: monthLabel(prev), ...last },
  };
}

function clean(body: Partial<ExpensePayload>) {
  // a known category, or the owner's own words when they picked "Other"
  const raw = str(body.category).replace(/\s+/g, ' ').slice(0, 40);
  const category = (EXPENSE_CATEGORIES as readonly string[]).find((c) => c.toLowerCase() === raw.toLowerCase()) ?? raw;
  if (!category) throw new InputError('Pick what this expense is for.', 400, 'category');
  const amount = Number(String(body.amount ?? '').replace(/[,₹\s]/g, ''));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) throw new InputError('Enter the amount you paid.', 400, 'amount');
  const day = str(body.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new InputError('Pick the date you paid.', 400, 'date');
  const date = dayStart(day);
  if (date.getTime() > Date.now() + 86_400_000) throw new InputError('The date can’t be in the future.', 400, 'date');
  const method = (EXPENSE_METHODS as readonly string[]).includes(str(body.method).toUpperCase()) ? str(body.method).toUpperCase() : 'CASH';
  return { category, amount: r2(amount), date, method, paidTo: str(body.paidTo).slice(0, 80) || null, note: str(body.note).slice(0, 300) || null };
}

export async function createExpense(db: TenantPrismaClient, userId: string, body: Partial<ExpensePayload>) {
  return row(await db.expense.create({ data: { ...clean(body), recordedByUserId: userId } }));
}

export async function updateExpense(db: TenantPrismaClient, id: string, body: Partial<ExpensePayload>) {
  const found = await db.expense.findUnique({ where: { id }, select: { id: true } });
  if (!found) throw new InputError('That expense was already deleted.', 404);
  return row(await db.expense.update({ where: { id }, data: clean(body) }));
}

export async function deleteExpense(db: TenantPrismaClient, id: string) {
  await db.expense.deleteMany({ where: { id } });
}

/** Copy last month's entries of the given categories (e.g. rent, salaries) into this month, dated the same day of month. */
export async function copyLastMonth(db: TenantPrismaClient, userId: string, month: string, categories: string[]) {
  const prev = monthBounds(shiftMonth(month, -1));
  const src = await db.expense.findMany({ where: { date: { gte: prev.from, lt: prev.to }, category: { in: categories } }, take: 200, select: { category: true, amount: true, date: true, paidTo: true, method: true, note: true } });
  if (!src.length) throw new InputError('Nothing to copy from last month.', 400);
  const [y, m] = month.split('-').map(Number);
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = istDay(new Date());
  const rows = src.map((e) => {
    const d = Math.min(Number(istDay(e.date).slice(8, 10)), daysIn);
    let day = `${month}-${String(d).padStart(2, '0')}`;
    if (day > today) day = today < `${month}-01` ? `${month}-01` : today;
    return { category: e.category, amount: e.amount, date: dayStart(day), paidTo: e.paidTo, method: e.method, note: e.note, recordedByUserId: userId };
  });
  await db.expense.createMany({ data: rows });
  return rows.length;
}
