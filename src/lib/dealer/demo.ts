/**
 * One-click demo gym for partners: its own gym, its own owner login (nobody knows the password),
 * sample members / plans / payments / check-ins. Opened read-only from the partner app.
 */
import crypto from 'crypto';
import { adminDB, createAndMigrateNewSchema, getDBConnection } from '@/lib/db/prisma';
import { hashPassword } from '@helpers/index';
import { normalizePlanFeatures } from '@/constants/planFeatures';
import { clearEntitlementsCache } from '@/lib/auth/entitlements';
import { gymCodeFrom, schemaNameFor } from '@/lib/gyms/validate';
import { DealerError } from './auth';

const DAY = 86_400_000;
const FIRST = ['Arun', 'Priya', 'Karthik', 'Divya', 'Rahul', 'Sneha', 'Vignesh', 'Anitha', 'Suresh', 'Meena', 'Praveen', 'Kavya', 'Rajesh', 'Lakshmi', 'Manoj', 'Deepa', 'Sathish', 'Nithya', 'Ganesh', 'Revathi', 'Ashok', 'Pooja', 'Dinesh', 'Swathi'];
const LAST = ['Kumar', 'S', 'R', 'Raj', 'M', 'Krishnan', 'Babu', 'N', 'Prakash', 'V'];

/** Small seeded random so the sample data looks natural but is the same every time. */
function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

export async function createDemoGym(actor: string | null) {
  const cfg = await adminDB.platformConfig.findUnique({ where: { key: 'platform' }, select: { demoGymId: true } });
  if (cfg?.demoGymId) {
    const g = await adminDB.gym.findUnique({ where: { id: cfg.demoGymId }, select: { id: true, meta: true } });
    if (g && (g.meta as { demo?: boolean } | null)?.demo) throw new DealerError('A demo gym already exists.', 409);
  }

  // the plan with the most features, so the demo shows everything
  const plans = await adminDB.plan.findMany({ where: { isActive: true }, select: { id: true, name: true, features: true } });
  if (!plans.length) throw new DealerError('Create at least one plan first (Plans page).', 409);
  const plan = plans
    .map((p) => ({ p, n: Object.values(normalizePlanFeatures(p.features).enabledFeatures).filter(Boolean).length }))
    .sort((a, b) => b.n - a.n)[0].p;

  const gymId = crypto.randomUUID();
  let code = '';
  let schemaName = '';
  for (let i = 0; i < 6; i++) {
    code = gymCodeFrom(crypto.randomBytes(6));
    schemaName = schemaNameFor('Gyment Demo Gym', new Date(), crypto.randomInt(0, 10000));
    const taken = await adminDB.gym.findFirst({ where: { OR: [{ code }, { schemaName }] }, select: { id: true } });
    if (!taken) break;
  }
  const email = `demo-${code.toLowerCase()}@demo.gyment.app`;
  const start = new Date();
  const renewal = new Date(start.getTime() + 3650 * DAY);

  const created = await adminDB.$transaction(async (tx) => {
    const gym = await tx.gym.create({
      data: {
        id: gymId, code, schemaName, name: 'Gyment Demo Gym', location: 'Anna Nagar', city: 'Chennai',
        ownerName: 'Demo Owner', status: 'ACTIVE', meta: { source: 'demo', demo: true, createdAt: start.toISOString() },
      },
    });
    // a login only for this gym; the password is random and never shown
    const user = await tx.user.create({ data: { name: 'Demo Owner', email, passwordHash: await hashPassword(crypto.randomBytes(24).toString('base64url')), status: 'ACTIVE' } });
    await tx.gymUser.create({ data: { gymId: gym.id, userId: user.id, role: 'GYM_ADMIN', status: 'ACTIVE', isPrimary: true } });
    await tx.gymSubscription.create({
      data: { gymId: gym.id, planId: plan.id, billingCycle: 'MONTHLY', status: 'ACTIVE', startDate: start, renewalDate: renewal, price: 0, notes: 'Demo gym (not a customer)', paymentStatus: 'WAIVED', amountPaid: 0, dueDate: start, waivedReason: 'Demo gym', waivedAt: start },
    });
    return { gym, user };
  });

  try {
    await createAndMigrateNewSchema(schemaName);
    await seedDemoData(schemaName);
    await seedDemoExtras(schemaName);
  } catch (e) {
    await adminDB.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE;`).catch(() => undefined);
    await adminDB.gym.delete({ where: { id: created.gym.id } }).catch(() => undefined);
    await adminDB.user.delete({ where: { id: created.user.id } }).catch(() => undefined);
    console.error('Demo gym failed:', e);
    throw new DealerError('Could not create the demo gym. Nothing was saved — please try again.', 500);
  }

  await adminDB.platformConfig.upsert({ where: { key: 'platform' }, update: { demoGymId: gymId }, create: { key: 'platform', demoGymId: gymId }, select: { key: true } });
  await adminDB.auditLog.create({ data: { type: 'CREATE', action: 'Demo gym created', details: `${plan.name} plan · sample data`, entityType: 'Gym', entityId: gymId, gymId, actorAdminId: actor } }).catch(() => undefined);
  clearEntitlementsCache();
  return { gymId, name: created.gym.name };
}

/** Plans, 24 members, their memberships, payments, a few dues and 30 days of check-ins. */
async function seedDemoData(schemaName: string) {
  const db = getDBConnection(schemaName);
  const r = rng(42);
  const now = Date.now();
  const plans = await Promise.all([
    db.membershipPlan.create({ data: { name: 'Monthly', durationMonths: 1, price: 1000 } }),
    db.membershipPlan.create({ data: { name: 'Quarterly', durationMonths: 3, price: 2700 } }),
    db.membershipPlan.create({ data: { name: 'Yearly', durationMonths: 12, price: 9000 } }),
  ]);
  let invoice = 1;
  for (let i = 0; i < 24; i++) {
    const plan = plans[i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
    const joinedDaysAgo = Math.floor(r() * 300) + 10;
    // most active, some ending soon, a few expired
    const endsIn = i % 8 === 0 ? -Math.floor(r() * 20) - 2 : i % 6 === 0 ? Math.floor(r() * 5) + 1 : Math.floor(r() * 60) + 8;
    const end = new Date(now + endsIn * DAY);
    const startDate = new Date(end.getTime() - plan.durationMonths * 30 * DAY);
    const price = Number(plan.price);
    const owes = i % 7 === 3 ? Math.round(price * 0.4) : 0;
    const m = await db.member.create({
      data: {
        memberCode: `M${String(1001 + i)}`,
        firstName: FIRST[i],
        lastName: LAST[i % LAST.length],
        phone: `90000${String(10000 + i).slice(-5)}`,
        gender: i % 2 ? 'FEMALE' : 'MALE',
        status: endsIn < 0 ? 'EXPIRED' : 'ACTIVE',
        joinedDate: new Date(now - joinedDaysAgo * DAY),
        goal: ['Weight loss', 'Muscle gain', 'Stay fit'][i % 3],
      },
    });
    const sub = await db.subscription.create({
      data: { memberId: m.id, planId: plan.id, startDate, endDate: end, status: endsIn < 0 ? 'EXPIRED' : 'ACTIVE', totalAmount: price, paidAmount: price - owes, balanceAmount: owes },
    });
    await db.payment.create({
      data: { invoiceNumber: `DEMO-${String(invoice++).padStart(4, '0')}`, memberId: m.id, subscriptionId: sub.id, amount: price - owes, paymentMethod: i % 3 === 0 ? 'CASH' : 'UPI', paymentDate: startDate },
    });
    // check-ins over the last 30 days (active members only)
    if (endsIn >= 0) {
      const rows = [];
      for (let d = 0; d < 30; d++) {
        if (r() < 0.55) {
          const day = new Date(now - d * DAY);
          day.setHours(6 + Math.floor(r() * 14), Math.floor(r() * 60), 0, 0);
          if (day.getTime() > now) continue; // never in the future (today)
          rows.push({ memberId: m.id, date: day, checkIn: day, method: 'QR_CODE' as const, status: 'PRESENT' as const });
        }
      }
      if (rows.length) await db.attendance.createMany({ data: rows });
    }
  }
}

const seededExtras = new Set<string>();

/**
 * Fills every other gym page with sample data (enquiries, expenses, trainers, workouts,
 * body measurements, notes). Safe to run again: each part is added only when it's empty.
 * Also runs when a partner opens the demo, so older demo gyms get filled too.
 */
export async function seedDemoExtras(schemaName: string) {
  if (seededExtras.has(schemaName)) return;
  const db = getDBConnection(schemaName);
  const now = Date.now();
  const at = (days: number, h = 10) => {
    const d = new Date(now + days * DAY);
    d.setHours(h, 0, 0, 0);
    return d;
  };
  const members = await db.member.findMany({ orderBy: { memberCode: 'asc' }, take: 24, select: { id: true, phone: true } });
  if (!members.length) return;

  if ((await db.enquiry.count()) === 0) {
    const E = [
      ['Harish', 'Weight loss', 'Walk-in', 'NEW', 0], ['Fathima', 'Personal training', 'Instagram', 'NEW', 0], ['Senthil', 'Muscle gain', 'Friend', 'FOLLOW_UP', 0],
      ['Janani', 'Yoga & cardio', 'Google', 'FOLLOW_UP', 1], ['Mohan', 'Monthly plan', 'Walk-in', 'FOLLOW_UP', 3], ['Keerthana', 'Weight loss', 'Instagram', 'NEW', 2],
      ['Ravi', 'Quarterly plan', 'Friend', 'JOINED', null], ['Bharath', 'Strength', 'Walk-in', 'LOST', null],
    ] as const;
    await db.enquiry.createMany({
      data: E.map(([name, interest, source, status, follow], i) => ({
        name, phone: `98000${String(20000 + i).slice(-5)}`, interest, source, status,
        followUpDate: follow === null ? null : at(follow), lastContactAt: status === 'NEW' ? null : at(-2 - i),
        note: status === 'LOST' ? 'Joined a gym closer to home' : status === 'FOLLOW_UP' ? 'Asked about the evening batch' : null,
        createdByName: 'Front desk',
      })),
    });
  }

  if ((await db.expense.count()) === 0) {
    const rows: { category: string; amount: number; date: Date; paidTo: string | null; method: string; note: string | null }[] = [];
    for (let m = 0; m < 3; m++) {
      const d = new Date(now);
      d.setMonth(d.getMonth() - m, 5);
      rows.push({ category: 'Rent', amount: 25000, date: new Date(d), paidTo: 'Building owner', method: 'BANK_TRANSFER', note: null });
      rows.push({ category: 'Salaries', amount: 30000, date: new Date(d.setDate(1)), paidTo: 'Trainers', method: 'BANK_TRANSFER', note: null });
      rows.push({ category: 'Electricity', amount: 6200 + m * 450, date: new Date(d.setDate(12)), paidTo: 'TNEB', method: 'UPI', note: null });
      rows.push({ category: 'Internet', amount: 999, date: new Date(d.setDate(15)), paidTo: 'Airtel', method: 'UPI', note: null });
    }
    rows.push({ category: 'Equipment', amount: 18500, date: at(-20), paidTo: 'Fitness Mart', method: 'CARD', note: 'New dumbbell set' });
    rows.push({ category: 'Maintenance', amount: 2400, date: at(-8), paidTo: 'Treadmill service', method: 'CASH', note: null });
    rows.push({ category: 'Marketing', amount: 3000, date: at(-15), paidTo: 'Instagram ads', method: 'CARD', note: null });
    await db.expense.createMany({ data: rows.filter((r) => r.date.getTime() <= now) });
  }

  if ((await db.trainer.count()) === 0) {
    const t1 = await db.trainer.create({ data: { name: 'Vikram Raj', phone: '9000099001', specialization: 'Strength & muscle gain', status: 'ACTIVE' } });
    const t2 = await db.trainer.create({ data: { name: 'Nisha Paul', phone: '9000099002', specialization: 'Weight loss & cardio', status: 'ACTIVE' } });
    const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const ex = (names: string[], d: string) => names.map((name) => ({ day: d, name, sets: 3, reps: '10-12', weight: '', restSec: 60, notes: '' }));
    for (let i = 0; i < 10; i++) {
      const t = i % 2 ? t2 : t1;
      await db.member.update({ where: { id: members[i].id }, data: { assignedTrainerId: t.id } });
      if (i < 6) {
        const strength = t.id === t1.id;
        await db.workoutPlan.create({
          data: {
            memberId: members[i].id, trainerId: t.id, isActive: true,
            title: strength ? 'Beginner - Muscle Gain' : 'Beginner - Fat Loss',
            notes: 'Warm up 10 minutes before every session.',
            exercises: strength
              ? [...ex(['Bench press', 'Incline dumbbell press', 'Tricep pushdown'], day[0]), ...ex(['Squats', 'Leg press', 'Calf raises'], day[1]), ...ex(['Lat pulldown', 'Seated row', 'Bicep curl'], day[3])]
              : [...ex(['Treadmill 20 min', 'Plank', 'Mountain climbers'], day[0]), ...ex(['Cycling 20 min', 'Lunges', 'Crunches'], day[2]), ...ex(['Skipping', 'Burpees', 'Leg raises'], day[4])],
          },
        });
      }
    }
  }

  if ((await db.memberMeasurement.count()) === 0) {
    const rows = [];
    for (let i = 0; i < 6; i++) {
      const start = 78 + i * 3;
      for (let w = 0; w < 6; w++) rows.push({ memberId: members[i].id, date: at(-(5 - w) * 14), weightKg: Math.round((start - w * 0.7) * 10) / 10, waistCm: 92 - w, addedBy: w % 2 ? 'member' : null });
    }
    await db.memberMeasurement.createMany({ data: rows });
  }

  if ((await db.memberNote.count()) === 0) {
    await db.memberNote.createMany({
      data: [
        { memberId: members[0].id, body: 'Prefers the morning batch. Knee is fine now.', authorName: 'Vikram Raj' },
        { memberId: members[1].id, body: 'Wants to lose 5 kg before her wedding in March.', authorName: 'Nisha Paul' },
        { memberId: members[3].id, body: 'Asked about a quarterly plan — follow up next week.', authorName: 'Front desk' },
      ],
    });
  }
  seededExtras.add(schemaName);
}
