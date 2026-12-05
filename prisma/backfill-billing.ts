/**
 * One-time billing backfill — only needed if the database was updated with
 * `prisma db push` (which skips the data steps in the manual_billing migration).
 *
 * Marks subscription periods created BEFORE billing existed as already paid
 * (that money was collected outside the app) and numbers their invoices.
 * Trials are marked waived. Periods that already have payments are never touched.
 *
 *   npx tsx prisma/backfill-billing.ts             # preview (changes nothing)
 *   npx tsx prisma/backfill-billing.ts --apply     # save
 *   npx tsx prisma/backfill-billing.ts --before=2026-12-05 --apply
 *
 * --before defaults to today 00:00 India time, so gyms added with the new flow are left alone.
 */
import { PrismaClient } from '../generate/admin/client';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }, { schema: 'admin' }) });
const SEQ = '"admin"."billing_doc_seq"';

async function main() {
  const apply = process.argv.includes('--apply');
  const beforeArg = process.argv.find((a) => a.startsWith('--before='))?.split('=')[1];
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const before = new Date(`${beforeArg ?? today}T00:00:00+05:30`);

  const subs = await prisma.gymSubscription.findMany({
    where: { createdAt: { lt: before }, paymentStatus: { in: ['PENDING', 'PARTIAL'] }, payments: { none: {} } },
    include: { gym: { select: { name: true } } },
    orderBy: { createdAt: 'asc' },
  });

  if (subs.length === 0) {
    console.log('Nothing to backfill — existing subscriptions are already settled.');
    return;
  }
  console.log(`${subs.length} unpaid period(s) created before ${before.toISOString().slice(0, 10)} with no payments:`);
  for (const s of subs) {
    console.log(`  ${s.gym.name.padEnd(28).slice(0, 28)} ${s.status.padEnd(9)} ₹${Number(s.price)}  ${s.startDate.toISOString().slice(0, 10)} → ${s.renewalDate.toISOString().slice(0, 10)}`);
  }
  if (!apply) {
    console.log('\nPreview only. Re-run with --apply to mark these as paid (trials as waived).');
    return;
  }

  await prisma.$executeRawUnsafe(`CREATE SEQUENCE IF NOT EXISTS ${SEQ} START 1`);
  for (const s of subs) {
    const trial = s.status === 'TRIAL';
    const free = Number(s.price) <= 0;
    let invoiceNo = s.invoiceNo;
    if (!invoiceNo && !free && !trial) {
      const r: { n: bigint }[] = await prisma.$queryRawUnsafe(`SELECT nextval('${SEQ}') AS n`);
      invoiceNo = `GYM-INV-${s.createdAt.getFullYear()}-${String(Number(r[0].n)).padStart(5, '0')}`;
    }
    await prisma.gymSubscription.update({
      where: { id: s.id },
      data: trial
        ? { paymentStatus: 'WAIVED', waivedReason: 'Free trial', waivedAt: new Date(), dueDate: s.startDate }
        : { paymentStatus: 'PAID', amountPaid: s.price, dueDate: s.startDate, invoiceNo },
    });
  }
  console.log(`\nUpdated ${subs.length} period(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
