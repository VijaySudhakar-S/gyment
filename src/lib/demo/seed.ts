/**
 * Sample data for a demo gym — every page of the gym app, the trainer app and the member app
 * has something to show. Dates are always relative to "now" (in IST), so a reset demo
 * always looks fresh: today's check-ins, payments this month, plans ending this week…
 */
import crypto from 'crypto';
import type { TenantPrismaClient } from '@/lib/db/prisma';

const DAY = 86_400_000;
const IST = 330 * 60_000;

/** Midnight (IST) of the day `daysAgo` days back, as a UTC timestamp. */
function istMidnight(daysAgo: number) {
  const t = new Date(Date.now() + IST);
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - IST - daysAgo * DAY;
}
/** A moment on an IST day: rawAt(0, 7, 30) = today 7:30 AM IST. */
const rawAt = (daysAgo: number, h: number, m = 0) => new Date(istMidnight(daysAgo) + (h * 60 + m) * 60_000);
/** Same, but a time later today becomes "a minute ago" (records can't be in the future). */
const at = (daysAgo: number, h: number, m = 0) => {
  const t = rawAt(daysAgo, h, m);
  return daysAgo >= 0 && t.getTime() > Date.now() ? new Date(Date.now() - 60_000) : t;
};
/** The calendar day (for @db.Date columns). */
const dateOnly = (daysAgo: number) => new Date(istMidnight(daysAgo) + IST);
const ymd = (d: Date) => new Date(d.getTime() + IST).toISOString().slice(0, 10);

/** Small seeded random so the data looks natural but is the same on every reset. */
function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

const PEOPLE: [string, string, 'MALE' | 'FEMALE'][] = [
  ['Arun', 'Kumar', 'MALE'], ['Priya', 'Shankar', 'FEMALE'], ['Karthik', 'Raja', 'MALE'], ['Divya', 'Murugan', 'FEMALE'],
  ['Rahul', 'Menon', 'MALE'], ['Sneha', 'Iyer', 'FEMALE'], ['Vignesh', 'Babu', 'MALE'], ['Anitha', 'Selvam', 'FEMALE'],
  ['Suresh', 'Pandian', 'MALE'], ['Meena', 'Krishnan', 'FEMALE'], ['Praveen', 'Nair', 'MALE'], ['Kavya', 'Ramesh', 'FEMALE'],
  ['Rajesh', 'Kannan', 'MALE'], ['Lakshmi', 'Narayanan', 'FEMALE'], ['Manoj', 'Prabhu', 'MALE'], ['Deepa', 'Venkat', 'FEMALE'],
  ['Sathish', 'Kumar', 'MALE'], ['Nithya', 'Balaji', 'FEMALE'], ['Ganesh', 'Moorthy', 'MALE'], ['Revathi', 'Sundar', 'FEMALE'],
  ['Ashok', 'Rajan', 'MALE'], ['Pooja', 'Mohan', 'FEMALE'], ['Dinesh', 'Kumar', 'MALE'], ['Swathi', 'Ganesh', 'FEMALE'],
  ['Hari', 'Prasad', 'MALE'], ['Janani', 'Ravi', 'FEMALE'], ['Mohan', 'Das', 'MALE'], ['Keerthana', 'Siva', 'FEMALE'],
  ['Bharath', 'Raj', 'MALE'], ['Abinaya', 'Senthil', 'FEMALE'], ['Naveen', 'Chandran', 'MALE'], ['Harini', 'Vel', 'FEMALE'],
  ['Saravanan', 'M', 'MALE'], ['Gayathri', 'Arul', 'FEMALE'], ['Vishal', 'Anand', 'MALE'], ['Ramya', 'Bose', 'FEMALE'],
];
const GOALS = ['Weight loss', 'Muscle gain', 'Stay fit', 'Strength', 'Better stamina'];

type Ex = { day: string; name: string; sets: number; reps: string; weight: string; restSec: number; notes: string };
const ex = (day: string, rows: [string, number, string, string?][]): Ex[] =>
  rows.map(([name, sets, reps, weight]) => ({ day, name, sets, reps, weight: weight ?? '', restSec: 60, notes: '' }));
const PPL: Ex[] = [
  ...ex('Mon', [['Bench press', 4, '8-10', '50 kg'], ['Incline dumbbell press', 3, '10-12', '16 kg'], ['Shoulder press', 3, '10', '14 kg'], ['Tricep pushdown', 3, '12-15', '20 kg']]),
  ...ex('Tue', [['Deadlift', 4, '6-8', '70 kg'], ['Lat pulldown', 3, '10-12', '45 kg'], ['Seated row', 3, '10-12', '40 kg'], ['Bicep curl', 3, '12', '10 kg']]),
  ...ex('Wed', [['Squats', 4, '8-10', '60 kg'], ['Leg press', 3, '12', '120 kg'], ['Lunges', 3, '12 each', '10 kg'], ['Calf raises', 4, '15']]),
  ...ex('Thu', [['Incline bench press', 4, '8-10', '40 kg'], ['Dumbbell fly', 3, '12', '12 kg'], ['Lateral raise', 3, '15', '6 kg'], ['Dips', 3, '10']]),
  ...ex('Fri', [['Pull-ups', 4, '6-8'], ['Barbell row', 3, '10', '40 kg'], ['Face pull', 3, '15', '15 kg'], ['Hammer curl', 3, '12', '10 kg']]),
  ...ex('Sat', [['Treadmill', 1, '20 min'], ['Plank', 3, '60 sec'], ['Hanging leg raise', 3, '12'], ['Cycling', 1, '15 min']]),
];
const FAT_LOSS: Ex[] = [
  ...ex('Mon', [['Treadmill', 1, '20 min'], ['Kettlebell swing', 3, '15', '12 kg'], ['Mountain climbers', 3, '30 sec'], ['Plank', 3, '45 sec']]),
  ...ex('Wed', [['Cycling', 1, '20 min'], ['Goblet squat', 3, '15', '10 kg'], ['Burpees', 3, '10'], ['Crunches', 3, '20']]),
  ...ex('Fri', [['Cross trainer', 1, '20 min'], ['Walking lunges', 3, '12 each'], ['Skipping', 3, '1 min'], ['Leg raises', 3, '15']]),
];
const BEGINNER: Ex[] = [
  ...ex('Mon', [['Chest press machine', 3, '12', '20 kg'], ['Lat pulldown', 3, '12', '30 kg'], ['Leg press', 3, '12', '60 kg']]),
  ...ex('Wed', [['Dumbbell shoulder press', 3, '12', '6 kg'], ['Seated row', 3, '12', '25 kg'], ['Bodyweight squat', 3, '15']]),
  ...ex('Fri', [['Push-ups', 3, '10'], ['Bicep curl', 3, '12', '6 kg'], ['Treadmill', 1, '15 min']]),
];

type PayRow = {
  id: string;
  invoiceNumber: string;
  memberId: string;
  subscriptionId: string | null;
  amount: number;
  paymentMethod: 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER';
  paymentDate: Date;
  createdAt: Date;
  notes: string | null;
  transactionRef?: string | null;
};

/** The member the "Member" demo login opens (always the first member). */
export const DEMO_MEMBER_PHONE = '9000011001';

export async function seedDemoGym(db: TenantPrismaClient, opts: { trainerUserId?: string | null; gymName?: string } = {}) {
  const r = rng(42);
  const now = Date.now();
  const id = () => crypto.randomUUID();

  /* settings: timings, holidays, UPI, rules */
  const year = new Date(now + IST).getUTCFullYear();
  const holidays = [
    [`${year}-01-14`, 'Pongal'], [`${year}-01-26`, 'Republic Day'], [`${year}-08-15`, 'Independence Day'], [`${year}-10-20`, 'Diwali'], [`${year}-12-25`, 'Christmas'],
    [`${year + 1}-01-14`, 'Pongal'], [`${year + 1}-01-26`, 'Republic Day'],
  ]
    .filter(([d]) => d >= ymd(new Date(now)))
    .map(([date, name]) => ({ date, name }));
  await db.gymSetting.createMany({
    data: [
      { key: 'profile_settings', value: JSON.stringify({ openTime: '05:30', closeTime: '22:00', weeklyOff: [], holidays, upiId: 'demogym@okaxis', paymentNote: 'Pay at the desk or scan the UPI QR', address: '2nd Avenue, Anna Nagar, Chennai 600040' }) },
      { key: 'membership_settings', value: JSON.stringify({ reminderDays: 5, graceDays: 3, blockWithDues: false, awayDays: 7 }) },
    ],
    skipDuplicates: true,
  });

  /* plans */
  const plans = [
    { id: id(), name: 'Monthly', durationMonths: 1, price: 1200, admissionFee: 500, description: 'Full gym access, 1 month', features: ['Gym floor', 'Cardio zone', 'Locker'] },
    { id: id(), name: 'Quarterly', durationMonths: 3, price: 3200, admissionFee: 500, description: 'Save ₹400 over monthly', features: ['Gym floor', 'Cardio zone', 'Locker', 'Diet chart'] },
    { id: id(), name: 'Half-yearly', durationMonths: 6, price: 5800, admissionFee: 0, description: 'No admission fee', features: ['Gym floor', 'Cardio zone', 'Locker', 'Diet chart', 'Body analysis'] },
    { id: id(), name: 'Yearly', durationMonths: 12, price: 9999, admissionFee: 0, description: 'Best value — includes trainer guidance', features: ['Everything in Half-yearly', 'Personal trainer guidance', '2 guest passes'] },
  ];
  await db.membershipPlan.createMany({ data: plans });

  /* trainers (the first one is the trainer login) */
  const trainers = [
    { id: id(), userId: opts.trainerUserId ?? null, name: 'Vikram Raj', phone: '9000099001', email: null, specialization: 'Strength & muscle gain', bio: 'Certified strength coach, 8 years on the floor.', status: 'ACTIVE' as const, joinedDate: at(400, 9) },
    { id: id(), userId: null, name: 'Nisha Paul', phone: '9000099002', email: null, specialization: 'Weight loss & cardio', bio: 'Helps beginners build the habit.', status: 'ACTIVE' as const, joinedDate: at(250, 9) },
    { id: id(), userId: null, name: 'Arjun Dev', phone: '9000099003', email: null, specialization: 'CrossFit & mobility', bio: null, status: 'ON_LEAVE' as const, joinedDate: at(120, 9) },
  ];
  await db.trainer.createMany({ data: trainers });

  /* members, their plan history and payments */
  type Kind = 'demo' | 'ending' | 'expired' | 'dues' | 'frozen' | 'new' | 'active';
  const kindOf = (i: number): Kind =>
    i === 0 ? 'demo' : i <= 4 ? 'ending' : i <= 9 ? 'expired' : i <= 14 ? 'dues' : i === 15 ? 'frozen' : i <= 21 ? 'new' : 'active';
  const members: { id: string; i: number; kind: Kind; joined: number; endsIn: number; trainer: number | null }[] = [];
  const memberRows = [];
  const subRows = [];
  const payRows: PayRow[] = [];
  const freezeRows = [];
  const activity: { memberId: string; type: string; text: string; actorName: string | null; createdAt: Date }[] = [];
  let inv = 1;

  for (let i = 0; i < PEOPLE.length; i++) {
    const kind = kindOf(i);
    const [first, last, gender] = PEOPLE[i];
    const plan = kind === 'demo' ? plans[3] : plans[i % 7 === 0 ? 3 : i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
    const len = plan.durationMonths * 30;
    const joined = kind === 'demo' ? 210 : kind === 'new' ? (i === 16 ? 0 : i === 17 ? 1 : 3 + Math.floor(r() * 18)) : 70 + Math.floor(r() * 330);
    const endsIn =
      kind === 'demo' ? 150
      : kind === 'ending' ? [1, 2, 4, 6][i - 1]
      : kind === 'expired' ? -[3, 6, 11, 18, 25][i - 5]
      : kind === 'new' ? len - joined
      : 8 + Math.floor(r() * Math.max(10, len - 10));
    const trainer = i < 26 ? (i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : null) : null;
    const memberId = id();
    members.push({ id: memberId, i, kind, joined, endsIn, trainer });
    memberRows.push({
      id: memberId,
      memberCode: `M${1001 + i}`,
      firstName: first,
      lastName: last,
      phone: kind === 'demo' ? DEMO_MEMBER_PHONE : `90000${String(11001 + i).slice(-5)}`,
      email: i % 4 === 0 ? `${first.toLowerCase()}.${last.toLowerCase()}@gmail.com` : null,
      gender,
      dob: new Date(Date.UTC(1985 + (i % 18), i % 12, 3 + (i % 25))),
      bloodGroup: ['O+', 'B+', 'A+', 'AB+', 'O-'][i % 5],
      emergencyName: i % 2 ? 'Father' : 'Spouse',
      emergencyPhone: `98410${String(20000 + i).slice(-5)}`,
      address: ['Anna Nagar', 'Kilpauk', 'Aminjikarai', 'Shenoy Nagar', 'Mogappair'][i % 5] + ', Chennai',
      status: kind === 'expired' ? ('EXPIRED' as const) : kind === 'frozen' ? ('FROZEN' as const) : ('ACTIVE' as const),
      joinedDate: at(joined, 8 + (i % 10)),
      goal: kind === 'demo' ? 'Muscle gain' : GOALS[i % GOALS.length],
      medicalNotes: i === 3 ? 'Mild knee pain — avoid heavy squats' : i === 12 ? 'Asthma — keeps inhaler in locker' : null,
      assignedTrainerId: trainer === null ? null : trainers[trainer].id,
      weeklyGoal: kind === 'demo' ? 5 : 3 + (i % 3),
      weightGoalKg: kind === 'demo' ? 74 : i % 4 === 1 ? 60 + (i % 10) : null,
    });

    // plan periods, newest first, back to the join date (max 6)
    const joinAt = Math.min(istMidnight(joined) + 9 * 3600_000, now - 30 * 60_000);
    let end = now + endsIn * DAY;
    for (let p = 0; p < 6; p++) {
      const start = Math.max(end - len * DAY, joinAt);
      const current = p === 0;
      // new joiners paid the admission fee with their first plan
      const price = plan.price + (current && kind === 'new' ? plan.admissionFee : 0);
      const owes = current && kind === 'dues' ? Math.round(price * [0.3, 0.5, 0.4, 0.25, 0.6][i - 10]) : 0;
      const subId = id();
      const status = current && kind !== 'expired' ? ('ACTIVE' as const) : ('EXPIRED' as const);
      subRows.push({ id: subId, memberId, planId: plan.id, startDate: new Date(start), endDate: new Date(end), status, totalAmount: price, paidAmount: price - owes, balanceAmount: owes, createdAt: new Date(Math.min(start, now)) });
      const paidAt = new Date(Math.min(start + (i % 5) * 3600_000, now - 5 * 60_000));
      const method = (['UPI', 'CASH', 'UPI', 'CARD', 'UPI', 'BANK_TRANSFER'] as const)[(i + p) % 6];
      if (price - owes > 0) {
        // dues members paid in two parts: most at the start, one more recently
        if (current && kind === 'dues' && i % 2 === 0) {
          const firstPart = Math.round((price - owes) * 0.6);
          payRows.push({ id: id(), invoiceNumber: `INV-${String(inv++).padStart(5, '0')}`, memberId, subscriptionId: subId, amount: firstPart, paymentMethod: method, paymentDate: paidAt, createdAt: paidAt, notes: 'Part payment' });
          const later = new Date(Math.min(start + 6 * DAY, now - 3600_000));
          payRows.push({ id: id(), invoiceNumber: `INV-${String(inv++).padStart(5, '0')}`, memberId, subscriptionId: subId, amount: price - owes - firstPart, paymentMethod: 'CASH' as const, paymentDate: later, createdAt: later, notes: null });
        } else {
          payRows.push({
            id: id(), invoiceNumber: `INV-${String(inv++).padStart(5, '0')}`, memberId, subscriptionId: subId, amount: price - owes, paymentMethod: method, paymentDate: paidAt, createdAt: paidAt,
            notes: p === 0 && plan.admissionFee && price > plan.price ? `Includes ₹${plan.admissionFee} admission` : null,
            transactionRef: method === 'UPI' ? `UPI${String(400000000 + i * 7919 + p * 131).slice(0, 9)}` : null,
          });
        }
      }
      if (!current) activity.push({ memberId, type: 'extend', text: `Renewed ${plan.name} plan`, actorName: 'Front desk', createdAt: new Date(Math.min(end, now)) });
      if (current && kind === 'frozen') {
        freezeRows.push({ id: id(), memberId, subscriptionId: subId, startDate: at(5, 9), endDate: at(-10, 9), days: 15, reason: 'Travelling to native place', createdBy: 'Front desk' });
        activity.push({ memberId, type: 'freeze', text: 'Membership paused for 15 days (travelling)', actorName: 'Front desk', createdAt: at(5, 9) });
      }
      end = start;
      // stop at the join date (a gap of under a week isn't another period)
      if (start - joinAt < 7 * DAY) break;
    }
    if (trainer !== null) activity.push({ memberId, type: 'trainer', text: `Assigned to ${trainers[trainer].name}`, actorName: 'Owner', createdAt: at(Math.max(joined - 1, 0), 10) });
  }

  // today's walk-in payment at the desk (so "Money received today" isn't empty)
  const todayPays = payRows.filter((p) => p.paymentDate.getTime() >= istMidnight(0));
  if (!todayPays.length) {
    const m = members.find((x) => x.kind === 'dues')!;
    const t = new Date(Math.max(now - 40 * 60_000, istMidnight(0) + 60_000));
    payRows.push({ id: id(), invoiceNumber: `INV-${String(inv++).padStart(5, '0')}`, memberId: m.id, subscriptionId: null, amount: 500, paymentMethod: 'UPI', paymentDate: t, createdAt: t, notes: 'Towards balance' });
  }

  await db.member.createMany({ data: memberRows });
  await db.subscription.createMany({ data: subRows });
  // dues: the "towards balance" payment above belongs to that member's current plan
  for (const p of payRows) if (!p.subscriptionId) p.subscriptionId = subRows.find((s) => s.memberId === p.memberId && s.status === 'ACTIVE')?.id ?? null;
  await db.payment.createMany({ data: payRows });
  if (freezeRows.length) await db.membershipFreeze.createMany({ data: freezeRows });

  /* check-ins: last 60 days, plus a busy "today" */
  const att = [];
  const nowIstMin = Math.floor((now - istMidnight(0)) / 60_000);
  for (const m of members) {
    const rate = m.kind === 'demo' ? 0.85 : m.kind === 'expired' ? 0.4 : 0.3 + r() * 0.45;
    const prefHour = [6, 7, 7, 8, 17, 18, 18, 19, 20][m.i % 9];
    for (let d = 60; d >= 0; d--) {
      if (d > m.joined) continue;
      const endDaysAgo = -m.endsIn;
      if (m.kind === 'expired' && d <= endDaysAgo) continue;
      if (m.kind === 'frozen' && d < 5) continue;
      const streak = m.kind === 'demo' && d <= 12; // the demo member has a 12-day streak
      if (!streak && r() > rate) continue;
      if (d === 0) {
        // today: only times that have already passed
        const mins = prefHour * 60 + Math.floor(r() * 50);
        if (mins > nowIstMin - 5) continue;
      }
      const inAt = rawAt(d, prefHour, Math.floor(r() * 50));
      if (inAt.getTime() > now) continue;
      const stay = 55 + Math.floor(r() * 50);
      const outAt = new Date(inAt.getTime() + stay * 60_000);
      att.push({ id: id(), memberId: m.id, date: inAt, checkIn: inAt, checkOut: outAt.getTime() < now ? outAt : null, method: r() < 0.7 ? ('QR_CODE' as const) : ('MANUAL' as const), status: 'PRESENT' as const, createdAt: inAt });
    }
  }
  // make sure today has a crowd, a few still inside
  const doneToday = new Set(att.filter((a) => a.date.getTime() >= istMidnight(0)).map((a) => a.memberId));
  const extra = members.filter((m) => !doneToday.has(m.id) && m.kind !== 'expired' && m.kind !== 'frozen').slice(0, Math.max(0, 9 - doneToday.size));
  extra.forEach((m, k) => {
    const inAt = new Date(Math.max(now - (12 + k * 17) * 60_000, istMidnight(0) + 60_000));
    att.push({ id: id(), memberId: m.id, date: inAt, checkIn: inAt, checkOut: k % 3 === 2 ? new Date(Math.min(inAt.getTime() + 50 * 60_000, now - 60_000)) : null, method: 'QR_CODE' as const, status: 'PRESENT' as const, createdAt: inAt });
  });
  // …and a couple of people working out right now
  const inside = att.filter((a) => a.date.getTime() >= istMidnight(0) && a.checkOut === null).length;
  if (inside < 2) {
    const busy = new Set(att.filter((a) => a.date.getTime() >= istMidnight(0)).map((a) => a.memberId));
    members
      .filter((m) => !busy.has(m.id) && m.kind !== 'expired' && m.kind !== 'frozen')
      .slice(0, 2 - inside)
      .forEach((m, k) => {
        const inAt = new Date(Math.max(now - (20 + k * 25) * 60_000, istMidnight(0) + 60_000));
        att.push({ id: id(), memberId: m.id, date: inAt, checkIn: inAt, checkOut: null, method: 'QR_CODE' as const, status: 'PRESENT' as const, createdAt: inAt });
      });
  }
  await db.attendance.createMany({ data: att });

  /* workouts */
  const [vikram, nisha] = trainers;
  await db.workoutTemplate.createMany({
    data: [
      { id: id(), title: 'Push · Pull · Legs (6 days)', notes: 'Intermediate split. Increase weight when all sets feel easy.', exercises: PPL, createdById: vikram.id },
      { id: id(), title: 'Fat loss circuit (3 days)', notes: 'Keep rest short. Walk 30 minutes on off days.', exercises: FAT_LOSS, createdById: nisha.id },
      { id: id(), title: 'Beginner full body', notes: 'First month — learn the form, light weights.', exercises: BEGINNER, createdById: vikram.id },
    ],
  });
  const planRows = [];
  for (const m of members.filter((x) => x.trainer !== null).slice(0, 12)) {
    const t = trainers[m.trainer!];
    const fat = m.trainer === 1;
    planRows.push({
      id: id(), memberId: m.id, trainerId: t.id, isActive: true,
      title: m.kind === 'demo' ? 'Push · Pull · Legs' : fat ? 'Fat loss circuit' : m.kind === 'new' ? 'Beginner full body' : 'Push · Pull · Legs',
      notes: 'Warm up 10 minutes before every session. Drink water between sets.',
      exercises: m.kind === 'demo' ? PPL : fat ? FAT_LOSS : m.kind === 'new' ? BEGINNER : PPL,
      createdAt: at(Math.min(m.joined, 40), 11), updatedAt: at(Math.min(m.joined, 10), 11),
    });
    activity.push({ memberId: m.id, type: 'workout', text: 'New workout plan from the trainer', actorName: t.name, createdAt: at(Math.min(m.joined, 40), 11) });
  }
  await db.workoutPlan.createMany({ data: planRows });

  // the demo member logged his workouts on the days he came
  const demo = members[0];
  const demoPlanId = planRows.find((p) => p.memberId === demo.id)?.id ?? null;
  const logs = [];
  for (let d = 12; d >= 1; d--) {
    const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(istMidnight(d) + IST).getUTCDay()];
    for (const e of PPL.filter((x) => x.day === wd).slice(0, 3)) {
      logs.push({ id: id(), memberId: demo.id, planId: demoPlanId, day: dateOnly(d), exercise: e.name, sets: e.sets, reps: e.reps, weight: e.weight || null, note: null, createdAt: at(d, 8) });
    }
  }
  if (logs.length) await db.workoutLog.createMany({ data: logs });

  /* body measurements (weight charts) */
  const meas = [];
  for (let w = 0; w < 8; w++) {
    meas.push({ id: id(), memberId: demo.id, date: at((7 - w) * 14, 8), weightKg: Math.round((82.4 - w * 0.75) * 10) / 10, bodyFat: Math.round((24 - w * 0.6) * 10) / 10, chestCm: 98 + w * 0.5, waistCm: 92 - w * 0.9, armsCm: 33 + w * 0.3, addedBy: w % 2 ? 'member' : null, note: w === 7 ? 'Great progress!' : null });
  }
  for (const m of members.filter((x) => x.trainer !== null && x.kind !== 'demo').slice(0, 8)) {
    const start = 64 + (m.i % 9) * 3;
    const loss = m.trainer === 1 ? 0.9 : -0.4;
    for (let w = 0; w < 4; w++) meas.push({ id: id(), memberId: m.id, date: at(Math.min(m.joined, 60) - w * 14 > 0 ? Math.min(m.joined, 60) - w * 14 : 0, 9), weightKg: Math.round((start - w * loss) * 10) / 10, bodyFat: null, chestCm: null, waistCm: 86 - w * (loss > 0 ? 1 : 0), armsCm: null, addedBy: null, note: null });
  }
  await db.memberMeasurement.createMany({ data: meas });
  activity.push({ memberId: demo.id, type: 'measure', text: 'Added body measurements — 77.2 kg', actorName: 'Vikram Raj', createdAt: at(0, 8) });

  /* notes */
  const note = (i: number, body: string, authorName: string, d: number) => ({ id: id(), memberId: members[i].id, body, authorName, createdAt: at(d, 12) });
  await db.memberNote.createMany({
    data: [
      note(0, 'Very regular. Wants to try for a powerlifting meet next year.', 'Vikram Raj', 20),
      note(0, 'Increase bench to 55 kg next week.', 'Vikram Raj', 3),
      note(1, 'Wants to lose 5 kg before her wedding in March.', 'Nisha Paul', 15),
      note(3, 'Knee pain — use leg press instead of squats for now.', 'Vikram Raj', 9),
      note(10, 'Will pay the balance on the 15th.', 'Front desk', 4),
      note(15, 'Paused while travelling. Back on the 25th.', 'Front desk', 5),
    ],
  });

  /* enquiries (some to call today) */
  const enq = (name: string, phone: string, interest: string, source: string, status: string, follow: number | null, note: string | null, created: number, extra: { memberId?: string; lastContactAt?: Date } = {}) => ({
    id: id(), name, phone, interest, source, status, followUpDate: follow === null ? null : at(-follow, 11), note, createdAt: at(created, 10 + (created % 8)), createdByName: 'Front desk', lastContactAt: extra.lastContactAt ?? (status === 'NEW' ? null : at(Math.max(created - 1, 0), 12)), memberId: extra.memberId ?? null,
  });
  await db.enquiry.createMany({
    data: [
      enq('Harish Kumar', '9884012345', 'Weight loss', 'Walk-in', 'NEW', 0, 'Came with a friend, wants a morning batch', 0),
      enq('Fathima Begum', '9884012346', 'Ladies batch', 'Instagram', 'NEW', null, null, 0),
      enq('Senthil Nathan', '9884012347', 'Muscle gain', 'Friend', 'FOLLOW_UP', 0, 'Asked about the yearly plan price', 3),
      enq('Janani Prakash', '9884012348', 'Yoga & cardio', 'Google', 'FOLLOW_UP', -1, 'Missed call yesterday — call again', 4),
      enq('Mohan Lal', '9884012349', 'Personal training', 'Walk-in', 'FOLLOW_UP', 2, 'Will decide after salary on the 1st', 5),
      enq('Keerthi Vasan', '9884012350', 'Weight loss', 'Instagram', 'NEW', 1, null, 1),
      enq('Ravi Shankar', '9884012351', 'Quarterly plan', 'Friend', 'FOLLOW_UP', 5, 'Interested in couple discount', 6),
      enq(`${PEOPLE[16][0]} ${PEOPLE[16][1]}`, memberRows[16].phone, 'Monthly plan', 'Walk-in', 'JOINED', null, 'Joined today 🎉', 2, { memberId: members[16].id }),
      enq(`${PEOPLE[18][0]} ${PEOPLE[18][1]}`, memberRows[18].phone, 'Strength', 'Google', 'JOINED', null, 'Joined after a free trial', 12, { memberId: members[18].id }),
      enq('Bharath Kumar', '9884012354', 'Strength', 'Walk-in', 'LOST', null, 'Joined a gym closer to his office', 20),
      enq('Sangeetha R', '9884012355', 'Zumba', 'Pamphlet', 'LOST', null, 'We don’t have Zumba yet', 25),
      enq('Ajay Kumar', '9884012356', 'Student plan', 'Instagram', 'NEW', 3, 'College student, asked for a discount', 2),
    ],
  });

  /* expenses: 6 months, so profit charts have shape */
  const exp: { id: string; category: string; amount: number; date: Date; paidTo: string; method: string; note: string | null; createdAt: Date }[] = [];
  for (let mo = 0; mo < 6; mo++) {
    const d = new Date(now + IST);
    const base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - mo, 1) - IST;
    const on = (day: number) => new Date(base + (day - 1) * DAY + 11 * 3600_000);
    const push = (day: number, category: string, amount: number, paidTo: string, method: string, note: string | null = null) => {
      const t = on(day);
      if (t.getTime() <= now) exp.push({ id: id(), category, amount, date: t, paidTo, method, note, createdAt: t });
    };
    push(1, 'Salaries', 45000, 'Trainers & front desk', 'BANK_TRANSFER');
    push(5, 'Rent', 30000, 'Building owner', 'BANK_TRANSFER');
    push(10, 'Electricity', 6800 + ((mo * 730) % 2100), 'TNEB', 'UPI');
    push(12, 'Water', 900, 'Water can supplier', 'CASH');
    push(15, 'Internet', 999, 'Airtel Fiber', 'UPI');
    if (mo % 2 === 0) push(8, 'Maintenance', 2400 + mo * 150, 'Treadmill service', 'CASH', 'Belt + lubrication');
    if (mo === 1) push(18, 'Equipment', 24500, 'Fitness Mart', 'CARD', '2 pairs of dumbbells, 1 bench');
    if (mo === 3) push(20, 'Equipment', 12000, 'Fitness Mart', 'CARD', 'New cable attachments');
    if (mo % 3 === 0) push(22, 'Marketing', 3000, 'Instagram ads', 'CARD');
    push(25, 'Supplies', 1200 + mo * 90, 'Cleaning supplies', 'CASH');
  }
  await db.expense.createMany({ data: exp });

  // recent check-in history lines for a few members
  for (const a of att.filter((x) => x.date.getTime() >= istMidnight(0)).slice(0, 6)) {
    activity.push({ memberId: a.memberId, type: 'checkin', text: 'Checked in at the desk', actorName: 'Front desk', createdAt: a.checkIn });
  }
  await db.memberActivity.createMany({ data: activity.map((a) => ({ id: id(), ...a })) });

  return { demoMemberId: demo.id, memberIds: members.map((m) => m.id), memberPhones: memberRows.map((m) => m.phone), trainerId: vikram.id };
}

/** Wipe every table of a tenant schema (not the migrations table). */
export async function wipeTenant(db: TenantPrismaClient, schemaName: string) {
  if (!/^[a-z0-9_]+$/i.test(schemaName)) throw new Error('Bad schema name');
  const rows = await db.$queryRawUnsafe<{ tablename: string }[]>(`SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename <> '_prisma_migrations'`, schemaName);
  if (!rows.length) return;
  await db.$executeRawUnsafe(`TRUNCATE ${rows.map((t) => `"${schemaName}"."${t.tablename}"`).join(', ')} CASCADE`);
}
