/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types for the billing models are loose until `prisma generate` is re-run */
/**
 * Billing service — the ONLY place that changes invoice / payment state.
 * Manual entry (Super Admin) and the future Razorpay webhook both call recordPayment().
 */
import { TRIAL_WAIVE_REASON } from '@/lib/billing/trial';
import { adminDB } from '@/lib/db/prisma';
import { clearEntitlementsCache } from '@/lib/auth/entitlements';
import { accrueForPayment, reverseForPayment } from '@/lib/dealer/commission';
import {
  BillingRuleError,
  derivePaymentStatus,
  evaluatePeriod,
  formatDocNo,
  fromPaise,
  quoteUpgrade,
  type UpgradeQuote,
  istDay,
  outstandingPaise,
  requireReason,
  toPaise,
  validatePayment,
  type InvoiceStatus,
  type PaymentInput,
  type SubStatus,
} from './rules';
import type { BillingConfig, NewPeriodBilling, RecordPaymentOptions, UpgradePreview } from '@/types/billing';
export type { BillingConfig, NewPeriodBilling, RecordPaymentOptions, UpgradePreview };


type Tx = any; // admin Prisma transaction client (typed loosely until `prisma generate` is re-run)
const db = adminDB as any;

export { BillingRuleError };

export class BillingNotFound extends Error {}
export class BillingConflict extends Error {}

/** Admin tables live in the "admin" Postgres schema (see createPrismaClientOptions('admin')). Raw SQL must name it. */
const S = '"admin"';
const SEQ = `${S}."billing_doc_seq"`;

let sequenceReady = false;

/**
 * Make sure the numbering sequence exists. The migration creates it, but a database
 * set up with `prisma db push` won't have it. If created here, it starts after the
 * highest number already used, so numbers never collide.
 */
async function ensureDocSequence(tx: Tx) {
  if (sequenceReady) return;
  await tx.$executeRawUnsafe(`CREATE SEQUENCE IF NOT EXISTS ${SEQ} START 1`);
  await tx.$queryRawUnsafe(`
    SELECT setval('${SEQ}', GREATEST(
      (SELECT last_value FROM ${SEQ}),
      COALESCE((SELECT MAX(CAST(substring(n FROM '([0-9]+)$') AS BIGINT)) FROM (
        SELECT "invoiceNo" AS n FROM ${S}."GymSubscription" WHERE "invoiceNo" IS NOT NULL
        UNION ALL
        SELECT "receiptNo" FROM ${S}."SubscriptionPayment"
      ) used), 0),
      1
    ))`);
  sequenceReady = true;
}

/** Next invoice / receipt number from a Postgres sequence (never duplicated). */
export async function nextDocNo(tx: Tx, kind: 'INV' | 'RCT'): Promise<string> {
  await ensureDocSequence(tx);
  const rows: { n: bigint | number }[] = await tx.$queryRawUnsafe(`SELECT nextval('${SEQ}') AS n`);
  return formatDocNo(kind, Number(rows[0].n));
}

export async function getBillingConfig(): Promise<BillingConfig> {
  // explicit columns: keeps working even when a newer migration hasn't been applied yet
  const c = await db.platformConfig
    .findUnique({ where: { key: 'platform' }, select: { graceDays: true, dueSoonDays: true, billingUpiId: true, billingPayeeName: true, billingBankDetails: true, platformName: true } })
    .catch(() => null);
  return {
    graceDays: c?.graceDays ?? 7,
    dueSoonDays: c?.dueSoonDays ?? 7,
    upiId: c?.billingUpiId ?? null,
    payeeName: c?.billingPayeeName ?? c?.platformName ?? null,
    bankDetails: c?.billingBankDetails ?? null,
  };
}

export async function newPeriodBilling(tx: Tx, opts: { price: number; startDate: Date; trial?: boolean }): Promise<NewPeriodBilling> {
  const pricePaise = toPaise(opts.price);
  // A period that started in the past (renewing after expiry/grace) is due today, never retroactively overdue
  const now = new Date();
  const due = opts.startDate > now ? opts.startDate : now;
  if (opts.trial) {
    return { paymentStatus: 'WAIVED', amountPaid: 0, dueDate: due, waivedReason: TRIAL_WAIVE_REASON, waivedAt: new Date(), invoiceNo: null };
  }
  if (!(pricePaise > 0)) return { paymentStatus: 'PAID', amountPaid: 0, dueDate: due, invoiceNo: null };
  return { paymentStatus: 'PENDING', amountPaid: 0, dueDate: due, invoiceNo: await nextDocNo(tx, 'INV') };
}

async function lockSubscription(tx: Tx, id: string) {
  // Row lock so two people (or a webhook retry) can't both pay the last rupee
  await tx.$queryRawUnsafe(`SELECT id FROM ${S}."GymSubscription" WHERE id = $1 FOR UPDATE`, id);
  const sub = await tx.gymSubscription.findUnique({ where: { id }, include: { gym: true, plan: true } });
  if (!sub) throw new BillingNotFound('Subscription not found');
  return sub;
}

async function hasNextPeriod(tx: Tx, sub: any) {
  const next = await tx.gymSubscription.findFirst({
    where: { gymId: sub.gymId, id: { not: sub.id }, status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] }, renewalDate: { gt: sub.renewalDate } },
    select: { id: true },
  });
  return !!next;
}

/** Recompute paid total from CAPTURED payments, then re-evaluate status (+ reactivate / suspend the gym). */
async function settle(tx: Tx, subId: string) {
  const sub = await tx.gymSubscription.findUnique({ where: { id: subId }, include: { gym: true } });
  const agg = await tx.subscriptionPayment.aggregate({ where: { subscriptionId: subId, status: 'CAPTURED' }, _sum: { amount: true } });
  const paidPaise = toPaise(agg._sum.amount ?? 0);
  const paymentStatus = derivePaymentStatus(toPaise(sub.price), paidPaise, sub.paymentStatus === 'WAIVED');

  const cfg = await getBillingConfig();
  const nextExists = await hasNextPeriod(tx, sub);
  // Re-evaluate from a "live" status so a payment can lift PAST_DUE / EXPIRED(unpaid) back up.
  const wasExpiredForNonPayment = sub.status === 'EXPIRED' && istDay(sub.renewalDate) >= istDay(new Date());
  const baseStatus: SubStatus = sub.status === 'PAST_DUE' || wasExpiredForNonPayment ? 'ACTIVE' : sub.status;
  const ev = evaluatePeriod(
    { status: baseStatus, startDate: sub.startDate, renewalDate: sub.renewalDate, dueDate: sub.dueDate, paymentStatus, hasNextPeriod: nextExists },
    istDay(new Date()),
    cfg.graceDays,
  );

  await tx.gymSubscription.update({
    where: { id: subId },
    data: { amountPaid: fromPaise(paidPaise), paymentStatus, status: ev.status },
  });

  if ((ev.status === 'ACTIVE' || ev.status === 'TRIAL' || ev.status === 'PAST_DUE') && sub.gym.status === 'SUSPENDED') {
    await tx.gym.update({ where: { id: sub.gymId }, data: { status: 'ACTIVE' } });
  }
  if (ev.suspend && sub.gym.status !== 'SUSPENDED') {
    const otherLive = await tx.gymSubscription.findFirst({
      where: { gymId: sub.gymId, id: { not: subId }, status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] } },
      select: { id: true },
    });
    if (!otherLive) await tx.gym.update({ where: { id: sub.gymId }, data: { status: 'SUSPENDED' } });
  }
  return { paymentStatus, paidPaise, status: ev.status };
}

export async function recordPayment(opts: RecordPaymentOptions) {
  const provider = opts.provider ?? 'MANUAL';
  // Idempotency for gateway retries
  if (opts.providerPaymentId) {
    const dup = await db.subscriptionPayment.findUnique({ where: { providerPaymentId: opts.providerPaymentId } });
    if (dup) return { payment: dup, duplicate: true };
  }

  const result = await db.$transaction(async (tx: Tx) => {
    const sub = await lockSubscription(tx, opts.subscriptionId);
    const remaining = outstandingPaise(toPaise(sub.price), toPaise(sub.amountPaid), sub.paymentStatus as InvoiceStatus);
    const clean = validatePayment(opts.input, {
      remainingPaise: remaining,
      invoiceStatus: sub.paymentStatus,
      subStatus: sub.status,
      allowGateway: provider === 'RAZORPAY',
    });
    if (clean.reference) {
      const dupRef = await tx.subscriptionPayment.findFirst({ where: { method: clean.method, reference: clean.reference } });
      if (dupRef) throw new BillingConflict(`Reference ${clean.reference} was already recorded (${dupRef.receiptNo}).`);
    }

    const payment = await tx.subscriptionPayment.create({
      data: {
        subscriptionId: sub.id,
        gymId: sub.gymId,
        amount: fromPaise(clean.amountPaise),
        method: clean.method,
        reference: clean.reference,
        paidAt: clean.paidAt,
        note: clean.note,
        receiptNo: await nextDocNo(tx, 'RCT'),
        provider,
        providerOrderId: opts.providerOrderId ?? null,
        providerPaymentId: opts.providerPaymentId ?? null,
        rawPayload: (opts.rawPayload as any) ?? undefined,
        recordedById: opts.actorAdminId,
      },
    });
    const state = await settle(tx, sub.id);
    // the gym's partner (dealer) earns their share of real money received
    await accrueForPayment(tx, { id: payment.id, gymId: sub.gymId, amount: payment.amount, paidAt: payment.paidAt });
    await tx.auditLog.create({
      data: {
        type: 'SUBSCRIPTION',
        action: `Payment recorded: ₹${fromPaise(clean.amountPaise).toLocaleString('en-IN')}`,
        details: `${sub.gym.name} · ${clean.method}${clean.reference ? ` (${clean.reference})` : ''} · ${payment.receiptNo} · invoice ${sub.invoiceNo ?? sub.id} now ${state.paymentStatus}`,
        entityType: 'SubscriptionPayment',
        entityId: payment.id,
        gymId: sub.gymId,
        actorAdminId: opts.actorAdminId,
      },
    });
    return { payment, state };
  });
  clearEntitlementsCache();
  return { ...result, duplicate: false };
}

export async function voidPayment(opts: { paymentId: string; reason: unknown; actorAdminId: string | null }) {
  const reason = requireReason(opts.reason);
  const result = await db.$transaction(async (tx: Tx) => {
    const p = await tx.subscriptionPayment.findUnique({ where: { id: opts.paymentId } });
    if (!p) throw new BillingNotFound('Payment not found');
    await lockSubscription(tx, p.subscriptionId);
    if (p.status !== 'CAPTURED') throw new BillingConflict('This payment was already voided.');
    if (p.provider === 'RAZORPAY') throw new BillingConflict('Gateway payments must be refunded from Razorpay, not voided.');
    await tx.subscriptionPayment.update({
      where: { id: p.id },
      data: { status: 'VOIDED', voidedReason: reason, voidedAt: new Date(), voidedById: opts.actorAdminId },
    });
    const state = await settle(tx, p.subscriptionId);
    await reverseForPayment(tx, p.id, `${p.receiptNo} voided — ${reason}`);
    await tx.auditLog.create({
      data: {
        type: 'SUBSCRIPTION',
        action: `Payment voided: ₹${Number(p.amount).toLocaleString('en-IN')}`,
        details: `${p.receiptNo} voided — ${reason}`,
        entityType: 'SubscriptionPayment',
        entityId: p.id,
        gymId: p.gymId,
        actorAdminId: opts.actorAdminId,
      },
    });
    return state;
  });
  clearEntitlementsCache();
  return result;
}

export async function waiveInvoice(opts: { subscriptionId: string; reason: unknown; actorAdminId: string | null }) {
  const reason = requireReason(opts.reason);
  const result = await db.$transaction(async (tx: Tx) => {
    const sub = await lockSubscription(tx, opts.subscriptionId);
    if (sub.status === 'CANCELLED') throw new BillingConflict('This subscription was cancelled.');
    if (sub.paymentStatus === 'WAIVED') throw new BillingConflict('This invoice is already waived.');
    if (sub.paymentStatus === 'PAID') throw new BillingConflict('This invoice is already paid. Void the payment first if it was a mistake.');
    await tx.gymSubscription.update({
      where: { id: sub.id },
      data: { paymentStatus: 'WAIVED', waivedReason: reason, waivedAt: new Date() },
    });
    const state = await settle(tx, sub.id);
    await tx.auditLog.create({
      data: {
        type: 'SUBSCRIPTION',
        action: 'Invoice waived',
        details: `${sub.gym.name} · ${sub.invoiceNo ?? sub.id} (₹${Number(sub.price).toLocaleString('en-IN')}) — ${reason}`,
        entityType: 'GymSubscription',
        entityId: sub.id,
        gymId: sub.gymId,
        actorAdminId: opts.actorAdminId,
      },
    });
    return state;
  });
  clearEntitlementsCache();
  return result;
}

/**
 * Daily job. Idempotent: running it twice (or after days of downtime) gives the same result.
 * Moves periods ACTIVE/TRIAL → PAST_DUE (grace) → EXPIRED and suspends gyms with nothing live.
 */
export async function runBillingCycle(now: Date = new Date()) {
  const cfg = await getBillingConfig();
  const today = istDay(now);
  const subs = await db.gymSubscription.findMany({
    where: { status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] } },
    include: { gym: { select: { id: true, name: true, status: true } } },
    orderBy: { renewalDate: 'asc' },
  });

  const latestEndByGym = new Map<string, Date>();
  for (const s of subs) {
    const cur = latestEndByGym.get(s.gymId);
    if (!cur || new Date(s.renewalDate) > cur) latestEndByGym.set(s.gymId, new Date(s.renewalDate));
  }

  const changes: { id: string; gymId: string; gymName: string; from: string; to: string; reason: string }[] = [];
  const suspendCandidates = new Set<string>();
  for (const s of subs) {
    const ev = evaluatePeriod(
      {
        status: s.status,
        startDate: s.startDate,
        renewalDate: s.renewalDate,
        dueDate: s.dueDate,
        paymentStatus: s.paymentStatus,
        hasNextPeriod: (latestEndByGym.get(s.gymId)?.getTime() ?? 0) > new Date(s.renewalDate).getTime(),
      },
      today,
      cfg.graceDays,
    );
    if (ev.status !== s.status) changes.push({ id: s.id, gymId: s.gymId, gymName: s.gym.name, from: s.status, to: ev.status, reason: ev.reason });
    if (ev.suspend) suspendCandidates.add(s.gymId);
  }

  const suspendedGymIds: string[] = [];
  await db.$transaction(async (tx: Tx) => {
    for (const c of changes) {
      await tx.gymSubscription.update({ where: { id: c.id }, data: { status: c.to } });
      await tx.auditLog.create({
        data: {
          type: 'SUBSCRIPTION',
          action: c.to === 'PAST_DUE' ? 'Subscription past due (grace period)' : c.to === 'EXPIRED' ? 'Subscription expired' : `Subscription ${c.to.toLowerCase()}`,
          details: `${c.gymName}: ${c.from} → ${c.to} (${c.reason.replace('_', ' ').toLowerCase()})`,
          entityType: 'GymSubscription',
          entityId: c.id,
          gymId: c.gymId,
        },
      });
    }
    for (const gymId of suspendCandidates) {
      const live = await tx.gymSubscription.findFirst({
        where: { gymId, status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] } },
        select: { id: true },
      });
      if (live) continue;
      const gym = await tx.gym.findUnique({ where: { id: gymId }, select: { status: true } });
      if (gym && gym.status !== 'SUSPENDED') {
        await tx.gym.update({ where: { id: gymId }, data: { status: 'SUSPENDED' } });
        suspendedGymIds.push(gymId);
      }
    }
  }, { timeout: 60_000 });

  if (changes.length || suspendedGymIds.length) clearEntitlementsCache();
  return {
    processedCount: changes.length,
    pastDueCount: changes.filter((c) => c.to === 'PAST_DUE').length,
    expiredCount: changes.filter((c) => c.to === 'EXPIRED').length,
    suspendedGymCount: suspendedGymIds.length,
    suspendedGymIds,
    changes,
  };
}

/** Shape used by list/detail APIs. */
export function invoiceView(sub: any) {
  const price = Number(sub.price);
  const paid = Number(sub.amountPaid ?? 0);
  const status = (sub.paymentStatus ?? 'PAID') as InvoiceStatus;
  const cancelled = sub.status === 'CANCELLED';
  return {
    invoiceNo: sub.invoiceNo ?? null,
    paymentStatus: status,
    amountPaid: paid,
    amountDue: cancelled ? 0 : fromPaise(outstandingPaise(toPaise(price), toPaise(paid), status)),
    dueDate: sub.dueDate ? new Date(sub.dueDate).toISOString() : null,
    waivedReason: sub.waivedReason ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Mid-period upgrade                                                 */
/* ------------------------------------------------------------------ */

const addCycle = (d: Date, cycle: 'MONTHLY' | 'YEARLY') => {
  const r = new Date(d);
  const day = r.getDate();
  if (cycle === 'YEARLY') r.setFullYear(r.getFullYear() + 1);
  else r.setMonth(r.getMonth() + 1);
  if (r.getDate() !== day) r.setDate(0); // month-end safe
  return r;
};

async function loadUpgradeContext(db0: any, gymId: string, planId: string, cycle: 'MONTHLY' | 'YEARLY') {
  const now = new Date();
  const [gym, plan, live, unpaid] = await Promise.all([
    db0.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true } }),
    db0.plan.findUnique({ where: { id: planId } }),
    db0.gymSubscription.findMany({
      where: { gymId, status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] } },
      include: { plan: { select: { name: true } } },
      orderBy: { startDate: 'desc' },
    }),
    db0.gymSubscription.count({ where: { gymId, status: { not: 'CANCELLED' }, paymentStatus: { in: ['PENDING', 'PARTIAL'] } } }),
  ]);
  if (!gym) throw new BillingNotFound('Gym not found');
  if (!plan) throw new BillingNotFound('Plan not found');
  const current = live.find((x: any) => new Date(x.startDate) <= now) ?? null;
  const queued = live.some((x: any) => new Date(x.startDate) > now);
  const newPrice = Number(cycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice);
  const quote = quoteUpgrade({
    current: current
      ? {
          status: current.status,
          planId: current.planId,
          price: Number(current.price),
          cycle: current.billingCycle,
          amountPaid: Number(current.amountPaid ?? 0),
          paymentStatus: current.paymentStatus,
          startDate: current.startDate,
          renewalDate: current.renewalDate,
        }
      : null,
    hasUnpaidInvoice: unpaid > 0,
    hasQueuedRenewal: queued,
    newPlan: { id: plan.id, price: newPrice, cycle, isActive: plan.isActive },
    today: istDay(now),
  });
  return { gym, plan, current, quote, now };
}

export async function previewUpgrade(gymId: string, planId: string, cycle: 'MONTHLY' | 'YEARLY'): Promise<UpgradePreview> {
  const { plan, current, quote, now } = await loadUpgradeContext(db, gymId, planId, cycle);
  return {
    ...quote,
    currentPlanName: current?.plan?.name ?? null,
    currentCycle: current?.billingCycle ?? null,
    currentEnds: current ? new Date(current.renewalDate).toISOString() : null,
    newPlanName: plan.name,
    cycle,
    newEnds: addCycle(now, cycle).toISOString(),
  };
}

/**
 * Apply an upgrade: the current period is closed (CANCELLED, payments stay on it),
 * a new period starts today on the bigger plan, invoiced at newPrice − credit.
 * Optionally records a payment against the new invoice.
 */
export async function applyUpgrade(opts: {
  gymId: string;
  planId: string;
  cycle: 'MONTHLY' | 'YEARLY';
  actorAdminId: string | null;
  payment?: PaymentInput | null;
}) {
  // Validate a payment up-front so nothing is written if it's wrong
  const pre = await loadUpgradeContext(db, opts.gymId, opts.planId, opts.cycle);
  if (!pre.quote.allowed) throw new BillingConflict(pre.quote.reason!);
  if (opts.payment) {
    if (toPaise(pre.quote.netPayable) <= 0) throw new BillingRuleError('Nothing to pay — the credit covers the upgrade.');
    validatePayment(opts.payment, { remainingPaise: toPaise(pre.quote.netPayable), invoiceStatus: 'PENDING', subStatus: 'ACTIVE' });
  }

  const created = await db.$transaction(async (tx: Tx) => {
    // Re-check inside the transaction (someone may have recorded/renewed meanwhile)
    const { plan, current, quote, now } = await loadUpgradeContext(tx, opts.gymId, opts.planId, opts.cycle);
    if (!quote.allowed || !current) throw new BillingConflict(quote.reason ?? 'Upgrade no longer possible');
    await lockSubscription(tx, current.id);

    const note = `Upgraded to ${plan.name} on ${istDay(now)} · credit ₹${quote.credit} for ${quote.daysRemaining} unused days`;
    await tx.gymSubscription.update({
      where: { id: current.id },
      data: { status: 'CANCELLED', notes: current.notes ? `${current.notes} | ${note}` : note },
    });
    const sub = await tx.gymSubscription.create({
      data: {
        gymId: opts.gymId,
        planId: plan.id,
        billingCycle: opts.cycle,
        status: 'ACTIVE',
        startDate: now,
        renewalDate: addCycle(now, opts.cycle),
        price: quote.netPayable,
        notes: `Upgrade from ${current.plan?.name ?? 'previous plan'}: ₹${quote.newPrice} − ₹${quote.credit} credit`,
        createdById: opts.actorAdminId,
        ...(await newPeriodBilling(tx, { price: quote.netPayable, startDate: now })),
      },
    });
    await tx.gym.update({ where: { id: opts.gymId }, data: { status: 'ACTIVE' } });
    await tx.auditLog.create({
      data: {
        type: 'SUBSCRIPTION',
        action: `Upgraded to ${plan.name}`,
        details: `${current.plan?.name ?? ''} → ${plan.name} (${opts.cycle.toLowerCase()}) · ₹${quote.newPrice} − ₹${quote.credit} credit = ₹${quote.netPayable}`,
        entityType: 'GymSubscription',
        entityId: sub.id,
        gymId: opts.gymId,
        actorAdminId: opts.actorAdminId,
      },
    });
    return { sub, quote };
  });
  clearEntitlementsCache();

  let payment: any = null;
  let paymentWarning: string | null = null;
  if (opts.payment) {
    try {
      payment = (await recordPayment({ subscriptionId: created.sub.id, input: opts.payment, actorAdminId: opts.actorAdminId })).payment;
    } catch (e: any) {
      paymentWarning = `Upgraded, but the payment wasn’t recorded: ${e?.message || 'unknown error'}`;
    }
  }
  return { subscription: created.sub, quote: created.quote, payment, paymentWarning };
}

/* ------------------------------------------------------------------ */
/* Extend (free days) and cancel                                      */
/* ------------------------------------------------------------------ */

export const EXTEND_MAX_DAYS = 90;

/**
 * Add free days to a running period (goodwill / compensation). No invoice change.
 * Only the latest live period can be extended, and the new end must be in the future.
 */
export async function extendPeriod(opts: { subscriptionId: string; days: unknown; reason: unknown; actorAdminId: string | null }) {
  const days = Number(opts.days);
  if (!Number.isInteger(days) || days < 1 || days > EXTEND_MAX_DAYS) {
    throw new BillingRuleError(`Extend by 1–${EXTEND_MAX_DAYS} whole days.`, 'days');
  }
  const reason = requireReason(opts.reason);

  const result = await db.$transaction(async (tx: Tx) => {
    const sub = await lockSubscription(tx, opts.subscriptionId);
    if (!['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(sub.status)) {
      throw new BillingConflict(`This period is ${String(sub.status).toLowerCase()}. Use Renew to start a new one.`);
    }
    if (await hasNextPeriod(tx, sub)) {
      throw new BillingConflict('A renewal is already queued after this period — extend that one instead.');
    }
    const newEnd = new Date(new Date(sub.renewalDate).getTime() + days * 86_400_000);
    if (istDay(newEnd) < istDay(new Date())) {
      throw new BillingConflict(`Even with ${days} more days this period would still have ended. Use Renew instead.`);
    }
    const note = `Extended ${days} day${days === 1 ? '' : 's'} on ${istDay(new Date())}: ${reason}`;
    await tx.gymSubscription.update({
      where: { id: sub.id },
      data: { renewalDate: newEnd, notes: sub.notes ? `${sub.notes} | ${note}` : note },
    });
    const state = await settle(tx, sub.id); // may lift PAST_DUE → ACTIVE and re-activate the gym
    await tx.auditLog.create({
      data: {
        type: 'SUBSCRIPTION',
        action: `Extended by ${days} days`,
        details: `${sub.gym.name}: ${istDay(sub.renewalDate)} → ${istDay(newEnd)} — ${reason}`,
        entityType: 'GymSubscription',
        entityId: sub.id,
        gymId: sub.gymId,
        actorAdminId: opts.actorAdminId,
      },
    });
    return { ...state, renewalDate: newEnd.toISOString() };
  });
  clearEntitlementsCache();
  return result;
}

/**
 * Cancel a period. Payments stay recorded; any unpaid balance stops counting as outstanding.
 * The gym is suspended only if nothing else is running today (cancelling a queued renewal doesn't suspend).
 */
export async function cancelPeriod(opts: { subscriptionId: string; reason: unknown; actorAdminId: string | null }) {
  const reason = requireReason(opts.reason);
  const result = await db.$transaction(async (tx: Tx) => {
    const sub = await lockSubscription(tx, opts.subscriptionId);
    if (!['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(sub.status)) {
      throw new BillingConflict(`This period is already ${String(sub.status).toLowerCase()}.`);
    }
    // Cancelling the running period while a renewal is queued would leave the gym with nothing until it starts
    const queuedAfter = await tx.gymSubscription.findFirst({
      where: { gymId: sub.gymId, id: { not: sub.id }, status: { in: ['ACTIVE', 'TRIAL'] }, startDate: { gt: new Date() } },
      select: { id: true },
    });
    if (queuedAfter && new Date(sub.startDate) <= new Date()) {
      throw new BillingConflict('A renewal is queued after this period. Cancel the queued renewal first, then this one.');
    }
    const note = `Cancelled on ${istDay(new Date())}: ${reason}`;
    await tx.gymSubscription.update({
      where: { id: sub.id },
      data: { status: 'CANCELLED', notes: sub.notes ? `${sub.notes} | ${note}` : note },
    });
    const now = new Date();
    const stillRunning = await tx.gymSubscription.findFirst({
      where: { gymId: sub.gymId, id: { not: sub.id }, status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] }, startDate: { lte: now } },
      select: { id: true },
    });
    const wasCurrent = new Date(sub.startDate) <= now;
    let suspended = false;
    if (wasCurrent && !stillRunning && sub.gym.status !== 'SUSPENDED') {
      await tx.gym.update({ where: { id: sub.gymId }, data: { status: 'SUSPENDED' } });
      suspended = true;
    } else if (!wasCurrent && sub.gym.status === 'ACTIVE') {
      // Cancelled the paid renewal of a gym still on its trial → it's a trial gym again
      const running = await tx.gymSubscription.findFirst({
        where: { gymId: sub.gymId, status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] }, startDate: { lte: now } },
        orderBy: { startDate: 'desc' },
        select: { status: true },
      });
      const otherQueued = await tx.gymSubscription.findFirst({
        where: { gymId: sub.gymId, id: { not: sub.id }, status: 'ACTIVE', startDate: { gt: now } },
        select: { id: true },
      });
      if (running?.status === 'TRIAL' && !otherQueued) await tx.gym.update({ where: { id: sub.gymId }, data: { status: 'TRIAL' } });
    }
    await tx.auditLog.create({
      data: {
        type: 'SUBSCRIPTION',
        action: 'Subscription cancelled',
        details: `${sub.gym.name} · ${sub.invoiceNo ?? sub.id} — ${reason}${suspended ? ' · gym suspended' : ''}`,
        entityType: 'GymSubscription',
        entityId: sub.id,
        gymId: sub.gymId,
        actorAdminId: opts.actorAdminId,
      },
    });
    return { suspended };
  });
  clearEntitlementsCache();
  return result;
}
