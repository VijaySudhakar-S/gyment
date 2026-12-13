/**
 * Dealer commission engine. Called from the billing service inside the same transaction
 * as the gym payment, so a commission can never exist without its payment (or outlive it).
 */
import { adminDB } from '@/lib/db/prisma';
import { DEFAULT_DEALER_SETTINGS, earningsFor, fromPaise, readyDate, toPaise } from './rules';
import type { DealerSettings } from '@/types/dealer';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the admin transaction client
type Tx = any;

export async function getDealerSettings(db: Tx = adminDB): Promise<DealerSettings> {
  const c = await db.platformConfig.findUnique({
    where: { key: 'platform' },
    select: {
      dealerEnabled: true, dealerRate1: true, dealerRate2: true, dealerRate3: true, dealerTier2Gyms: true, dealerTier3Gyms: true,
      dealerBonus: true, dealerHoldDays: true, dealerMinPayout: true, dealerMonths: true, demoGymId: true,
    },
  });
  if (!c) return DEFAULT_DEALER_SETTINGS;
  return {
    enabled: c.dealerEnabled,
    rate1: c.dealerRate1,
    rate2: c.dealerRate2,
    rate3: c.dealerRate3,
    tier2Gyms: c.dealerTier2Gyms,
    tier3Gyms: c.dealerTier3Gyms,
    bonus: c.dealerBonus,
    holdDays: c.dealerHoldDays,
    minPayout: c.dealerMinPayout,
    months: c.dealerMonths,
    demoGymId: c.demoGymId,
  };
}

/** Gyms of this dealer that are paying customers right now (not on trial, not stopped). */
export const payingGymsCount = (dealerId: string, db: Tx = adminDB): Promise<number> =>
  db.dealerGym.count({ where: { dealerId, gym: { status: 'ACTIVE', subscriptions: { some: { status: { in: ['ACTIVE', 'PAST_DUE'] } } } } } });

/** A gym payment was recorded → create the dealer's commission (+ first-payment bonus). */
export async function accrueForPayment(tx: Tx, payment: { id: string; gymId: string; amount: unknown; paidAt: Date }) {
  const link = await tx.dealerGym.findUnique({ where: { gymId: payment.gymId }, include: { dealer: { select: { id: true, status: true } } } });
  if (!link || link.dealer.status !== 'ACTIVE') return null;
  const settings = await getDealerSettings(tx);
  const paying = await payingGymsCount(link.dealerId, tx);
  const e = earningsFor({
    paymentPaise: toPaise(Number(payment.amount)),
    payingGyms: paying,
    bonusGiven: link.bonusGiven,
    linkedAt: link.linkedAt,
    paidAt: payment.paidAt,
    settings,
  });
  const readyOn = readyDate(new Date(), settings.holdDays);
  const base = Number(payment.amount);
  if (e.commission > 0) {
    await tx.dealerCommission.create({
      data: { dealerId: link.dealerId, gymId: payment.gymId, paymentId: payment.id, kind: 'COMMISSION', baseAmount: base, rate: e.rate, amount: fromPaise(e.commission), readyOn },
    });
  }
  if (e.bonus > 0) {
    await tx.dealerCommission.create({
      data: { dealerId: link.dealerId, gymId: payment.gymId, paymentId: payment.id, kind: 'BONUS', baseAmount: base, rate: null, amount: fromPaise(e.bonus), readyOn },
    });
    await tx.dealerGym.update({ where: { gymId: payment.gymId }, data: { bonusGiven: true } });
  }
  return e;
}

/**
 * A gym payment was voided/refunded → reverse what it earned.
 * Already paid out? The amount is taken back from the dealer's next payout (a negative entry).
 */
export async function reverseForPayment(tx: Tx, paymentId: string, reason: string) {
  const rows = await tx.dealerCommission.findMany({ where: { paymentId, status: { not: 'REVERSED' }, amount: { gt: 0 } } });
  for (const c of rows) {
    if (c.status === 'PAID') {
      await tx.dealerCommission.create({
        data: {
          dealerId: c.dealerId,
          gymId: c.gymId,
          paymentId: `${paymentId}:clawback`,
          kind: c.kind,
          baseAmount: c.baseAmount,
          rate: c.rate,
          amount: -Number(c.amount),
          status: 'READY',
          readyOn: new Date(),
          reversedReason: `Taken back: ${reason}`,
        },
      });
    } else {
      await tx.dealerCommission.update({ where: { id: c.id }, data: { status: 'REVERSED', reversedReason: reason } });
    }
    // the bonus can be earned again on the gym's next real payment
    if (c.kind === 'BONUS') await tx.dealerGym.updateMany({ where: { gymId: c.gymId }, data: { bonusGiven: false } });
  }
  return rows.length;
}

/** Daily: commissions past the refund window become payable. */
export async function releaseReadyCommissions(now = new Date()) {
  const r = await adminDB.dealerCommission.updateMany({ where: { status: 'PENDING', readyOn: { lte: now } }, data: { status: 'READY' } });
  return r.count;
}
