/* Run: node --experimental-strip-types scripts/check-dealer-rules.ts — partner commission maths. */
import { DEFAULT_DEALER_SETTINGS as S, commissionPaise, earningsFor, levelFor, withinWindow, readyDate, codeBase, CODE_RE, toPaise } from '../src/lib/dealer/rules.ts';

let pass = 0, fail = 0;
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log('FAIL', m, '→ got', a, 'want', b); } };

eq(levelFor(0, S).key, 'starter', '0 gyms = Starter'); eq(levelFor(9, S).rate, 20, '9 gyms = 20%');
eq(levelFor(10, S).key, 'silver', '10 gyms = Silver'); eq(levelFor(24, S).rate, 25, '24 gyms = 25%');
eq(levelFor(25, S).key, 'gold', '25 gyms = Gold'); eq(levelFor(25, S).nextAt, null, 'Gold has no next level');
eq(levelFor(3, S).nextAt, 10, 'next level at 10');
eq(commissionPaise(toPaise(1000), 20), 20000, '20% of ₹1000 = ₹200');
eq(commissionPaise(toPaise(999), 20), 19900, '20% of ₹999 = ₹199 (rounded down)');
eq(commissionPaise(toPaise(1499.5), 25), 37400, '25% of ₹1499.50 = ₹374');
eq(commissionPaise(0, 20), 0, 'nothing paid = nothing earned'); eq(commissionPaise(-500, 20), 0, 'negative'); eq(commissionPaise(10000, 0), 0, '0%');
const base = { paymentPaise: toPaise(1000), payingGyms: 0, linkedAt: new Date('2026-01-01'), paidAt: new Date('2026-02-01'), settings: S };
eq(earningsFor({ ...base, bonusGiven: false }), { rate: 20, commission: 20000, bonus: 30000 }, 'first payment: ₹200 + ₹300 bonus');
eq(earningsFor({ ...base, bonusGiven: true }), { rate: 20, commission: 20000, bonus: 0 }, 'renewal: no bonus');
eq(earningsFor({ ...base, bonusGiven: false, payingGyms: 12 }).rate, 25, 'Silver partner gets 25%');
eq(earningsFor({ ...base, bonusGiven: false, settings: { ...S, enabled: false } }), { rate: 0, commission: 0, bonus: 0 }, 'program off');
eq(earningsFor({ ...base, bonusGiven: false, paymentPaise: 0 }), { rate: 0, commission: 0, bonus: 0 }, 'free trial earns nothing');
eq(earningsFor({ ...base, bonusGiven: false, settings: { ...S, bonus: 0 } }).bonus, 0, 'bonus turned off');
eq(withinWindow(new Date('2026-01-15'), new Date('2030-12-31'), 0), true, 'lifetime');
eq(withinWindow(new Date('2026-01-15'), new Date('2028-01-14'), 24), true, '24 months: inside');
eq(withinWindow(new Date('2026-01-15'), new Date('2028-01-16'), 24), false, '24 months: after');
eq(earningsFor({ ...base, bonusGiven: false, paidAt: new Date('2029-01-01'), settings: { ...S, months: 24 } }).commission, 0, 'no commission after the window');
eq(readyDate(new Date('2026-01-01T00:00:00Z'), 15).toISOString(), '2026-01-16T00:00:00.000Z', 'payable after 15 days');
eq(codeBase('Ravi Kumar'), 'GYM-RAVIK', 'code from name'); eq(codeBase('Al'), 'GYM-ALPR', 'short name');
eq(CODE_RE.test('GYM-RAVIK24'), true, 'valid code'); eq(CODE_RE.test('GYM-ALPR7'), false, 'needs 2+ digits');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
