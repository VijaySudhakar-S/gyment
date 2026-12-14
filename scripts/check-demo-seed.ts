/**
 * Checks the demo sample data without a database: every page gets data, nothing is dated
 * in the future, and the numbers add up. Run: node --experimental-strip-types scripts/check-demo-seed.ts
 */
import { seedDemoGym, DEMO_MEMBER_PHONE } from '../src/lib/demo/seed.ts';

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
const model = (name: string) => ({
  createMany: async ({ data }: { data: Row[] }) => {
    (tables[name] ??= []).push(...data);
    return { count: data.length };
  },
});
const db = new Proxy({}, { get: (_t, k: string) => model(k) }) as never;

let pass = 0;
let fail = 0;
const ok = (cond: unknown, msg: string) => {
  if (cond) pass++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const IST = 330 * 60_000;
const todayStart = (() => {
  const t = new Date(Date.now() + IST);
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - IST;
})();

const res = await seedDemoGym(db, { trainerUserId: 'user-trainer' });
const now = Date.now() + 1000;
const t = (r: Row, k: string) => (r[k] instanceof Date ? (r[k] as Date).getTime() : NaN);

// every page has data
for (const name of ['gymSetting', 'membershipPlan', 'trainer', 'member', 'subscription', 'payment', 'attendance', 'workoutTemplate', 'workoutPlan', 'workoutLog', 'memberMeasurement', 'memberNote', 'enquiry', 'expense', 'memberActivity', 'membershipFreeze']) {
  ok((tables[name]?.length ?? 0) > 0, `${name} has rows`);
}

// nothing recorded in the future
const past: [string, string][] = [['payment', 'paymentDate'], ['payment', 'createdAt'], ['attendance', 'checkIn'], ['expense', 'date'], ['enquiry', 'createdAt'], ['memberNote', 'createdAt'], ['memberActivity', 'createdAt'], ['memberMeasurement', 'date'], ['member', 'joinedDate'], ['workoutPlan', 'createdAt'], ['subscription', 'createdAt']];
for (const [name, key] of past) {
  const bad = tables[name].filter((r) => !(t(r, key) <= now));
  ok(bad.length === 0, `${name}.${key} never in the future (${bad.length} bad)`);
}
ok(tables.attendance.every((a) => a.checkOut === null || t(a, 'checkOut') <= now), 'check-outs are in the past');
ok(tables.attendance.every((a) => a.checkOut === null || t(a, 'checkOut') > t(a, 'checkIn')), 'check-out after check-in');

// members & money
const members = tables.member;
ok(members.length === 36, '36 members');
ok(new Set(members.map((m) => m.phone)).size === members.length, 'member phones unique');
ok(new Set(members.map((m) => m.memberCode)).size === members.length, 'member codes unique');
ok(members.some((m) => m.phone === DEMO_MEMBER_PHONE), 'demo member exists');
ok(res.demoMemberId === members.find((m) => m.phone === DEMO_MEMBER_PHONE)?.id, 'demo member id returned');
ok(new Set(tables.payment.map((p) => p.invoiceNumber)).size === tables.payment.length, 'invoice numbers unique');
ok(tables.payment.every((p) => (p.amount as number) > 0), 'payments are positive');
ok(tables.payment.every((p) => typeof p.subscriptionId === 'string'), 'every payment belongs to a plan');
for (const s of tables.subscription) {
  const paid = tables.payment.filter((p) => p.subscriptionId === s.id).reduce((a, p) => a + (p.amount as number), 0);
  if (Math.abs(paid - (s.paidAmount as number)) > 0.01) {
    ok(false, `subscription ${s.id} paid ${s.paidAmount} but payments add to ${paid}`);
    break;
  }
  if ((s.totalAmount as number) !== (s.paidAmount as number) + (s.balanceAmount as number)) {
    ok(false, 'total = paid + balance');
    break;
  }
  if (t(s, 'startDate') >= t(s, 'endDate')) {
    ok(false, 'start before end');
    break;
  }
}
ok(true, 'subscriptions add up');
const active = tables.subscription.filter((s) => s.status === 'ACTIVE');
ok(members.filter((m) => m.status !== 'EXPIRED').every((m) => active.some((s) => s.memberId === m.id)), 'every active member has an active plan');
ok(members.filter((m) => m.status === 'EXPIRED').every((m) => !active.some((s) => s.memberId === m.id)), 'expired members have no active plan');
// periods of one member never overlap
for (const m of members) {
  const subs = tables.subscription.filter((s) => s.memberId === m.id).sort((a, b) => t(a, 'startDate') - t(b, 'startDate'));
  for (let i = 1; i < subs.length; i++) if (t(subs[i], 'startDate') < t(subs[i - 1], 'endDate') - 1000) ok(false, `${m.firstName}: plans overlap`);
  if (subs.length && t(subs[0], 'startDate') < t(m, 'joinedDate') - 86_400_000) ok(false, `${m.firstName}: plan starts before joining`);
}
const soon = active.filter((s) => t(s, 'endDate') > Date.now() && t(s, 'endDate') < Date.now() + 7 * 86_400_000);
ok(soon.length >= 4, `plans ending this week: ${soon.length}`);
ok(active.filter((s) => (s.balanceAmount as number) > 0).length >= 5, 'members with dues');
ok(members.filter((m) => t(m, 'joinedDate') >= Date.now() - 30 * 86_400_000).length >= 5, 'new members this month');
ok(tables.payment.some((p) => t(p, 'paymentDate') >= todayStart), 'money received today');
const months = new Set(tables.payment.map((p) => new Date(t(p, 'paymentDate') + IST).toISOString().slice(0, 7)));
ok(months.size >= 6, `payments across ${months.size} months (charts)`);

// check-ins
const todayIns = tables.attendance.filter((a) => t(a, 'checkIn') >= todayStart);
ok(todayIns.length >= 5, `check-ins today: ${todayIns.length}`);
ok(todayIns.some((a) => a.checkOut === null), 'someone is still inside');
const demoDays = new Set(tables.attendance.filter((a) => a.memberId === res.demoMemberId).map((a) => new Date(t(a, 'checkIn') + IST).toISOString().slice(0, 10)));
let streak = 0;
for (let d = 1; d <= 30; d++) if (demoDays.has(new Date(todayStart + IST - d * 86_400_000).toISOString().slice(0, 10))) streak++; else break;
ok(streak >= 10, `demo member streak ${streak} days`);
const expiredIds = new Set(members.filter((m) => m.status === 'EXPIRED').map((m) => m.id));
ok(tables.attendance.filter((a) => expiredIds.has(a.memberId as string)).every((a) => {
  const end = tables.subscription.filter((s) => s.memberId === a.memberId).reduce((x, s) => Math.max(x, t(s, 'endDate')), 0);
  return t(a, 'checkIn') <= end;
}), 'expired members have no check-ins after their plan ended');

// trainers, workouts, demo member
ok(tables.trainer.find((x) => x.userId === 'user-trainer')?.name === 'Vikram Raj', 'trainer login linked to Vikram');
ok(members.filter((m) => m.assignedTrainerId === res.trainerId).length >= 5, 'trainer has assigned members');
ok(tables.workoutPlan.some((p) => p.memberId === res.demoMemberId), 'demo member has a workout plan');
ok(tables.workoutLog.every((l) => l.memberId === res.demoMemberId), 'workout logs belong to the demo member');
ok(tables.memberMeasurement.filter((x) => x.memberId === res.demoMemberId).length >= 6, 'demo member weight history');
ok(members.find((m) => m.id === res.demoMemberId)?.weightGoalKg === 74, 'demo member weight goal');

// enquiries
const enq = tables.enquiry;
const tomorrow = todayStart + 86_400_000;
const callToday = enq.filter((e) => ['NEW', 'FOLLOW_UP'].includes(e.status as string) && ((e.followUpDate && t(e, 'followUpDate') < tomorrow) || (!e.followUpDate && e.status === 'NEW')));
ok(callToday.length >= 3, `enquiries to call today: ${callToday.length}`);
for (const st of ['NEW', 'FOLLOW_UP', 'JOINED', 'LOST']) ok(enq.some((e) => e.status === st), `an enquiry is ${st}`);
ok(enq.filter((e) => e.status === 'JOINED').every((e) => members.some((m) => m.id === e.memberId)), 'joined enquiries link to members');

// expenses
const expMonths = new Set(tables.expense.map((e) => new Date(t(e, 'date') + IST).toISOString().slice(0, 7)));
ok(expMonths.size >= 6, `expenses across ${expMonths.size} months`);
ok(tables.expense.every((e) => ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'].includes(e.method as string)), 'expense methods valid');

// settings
const prof = JSON.parse(tables.gymSetting.find((x) => x.key === 'profile_settings')!.value as string);
ok(/^\d\d:\d\d$/.test(prof.openTime) && /^\d\d:\d\d$/.test(prof.closeTime), 'gym timings set');
ok(prof.holidays.length > 0 && prof.holidays.every((h: { date: string }) => h.date >= new Date(Date.now() + IST).toISOString().slice(0, 10)), 'upcoming holidays only');

console.log(`demo seed: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
