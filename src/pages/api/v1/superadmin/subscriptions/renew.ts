import type { NextApiRequest, NextApiResponse } from 'next';
import { clearEntitlementsCache } from '@helpers/entitlements';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { SUBSCRIPTION } from '@responseMessages/superadmin';
import { HttpError, NotFoundError, BadRequestError } from '@errors/index';
import { BillingCycle, GymSubscriptionStatus, ActivityType } from '@adminDB/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { newPeriodBilling, recordPayment } from '@/lib/billing/service';
import { BillingRuleError, istDay, toPaise, validatePayment } from '@/lib/billing/rules';
import { sendBillingError, paymentView } from '@/lib/billing/http';
import { GymSubscriptionResponseDTO } from '@interface/subscription';

function formatSubscription(sub: any): GymSubscriptionResponseDTO {
  return {
    id: sub.id,
    gymId: sub.gymId,
    gymName: sub.gym?.name || '',
    gymCode: sub.gym?.code || '',
    ownerName: sub.gym?.ownerName || null,
    contactEmail: sub.gym?.contactEmail || null,
    contactPhone: sub.gym?.contactPhone || null,
    planId: sub.planId,
    planName: sub.plan?.name || '',
    billingCycle: sub.billingCycle,
    status: sub.status,
    startDate: sub.startDate ? new Date(sub.startDate).toISOString() : new Date().toISOString(),
    renewalDate: sub.renewalDate ? new Date(sub.renewalDate).toISOString() : new Date().toISOString(),
    price: Number(sub.price),
    notes: sub.notes ?? null,
    createdAt: sub.createdAt ? new Date(sub.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: sub.updatedAt ? new Date(sub.updatedAt).toISOString() : new Date().toISOString(),
  };
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({
      status: false,
      message: `Method ${req.method} Not Allowed`,
    });
  }

  try {
    const { gymId, planId, billingCycle, startDate: customStart, renewalDate: customRenewal, price, notes } = req.body || {};

    if (!gymId || typeof gymId !== 'string') {
      return res.status(400).json({ status: false, message: 'Gym ID is required' });
    }

    const gym = await adminDB.gym.findUnique({
      where: { id: gymId },
      include: {
        subscriptions: {
          where: { status: { not: 'CANCELLED' } },
          orderBy: { renewalDate: 'desc' },
          take: 1,
          include: { plan: true },
        },
      },
    });

    if (!gym) {
      throw new NotFoundError(SUBSCRIPTION.ERROR.GYM_NOT_FOUND);
    }

    // Renew on the chosen plan, else the gym's current plan. Never guess a plan.
    const currentPlan = gym.subscriptions[0]?.plan ?? null;
    let plan;
    if (planId) {
      plan = await adminDB.plan.findUnique({ where: { id: planId } });
      if (!plan) throw new NotFoundError('Selected plan was not found');
      // Existing customers may renew a now-disabled plan; switching to one is not allowed
      if (!plan.isActive && plan.id !== currentPlan?.id) {
        throw new BadRequestError(`The ${plan.name} plan is disabled. Enable it on the Plans page or choose another plan.`);
      }
    } else if (currentPlan) {
      plan = currentPlan;
    } else {
      throw new BadRequestError('Choose a plan — this gym has no previous plan to renew.');
    }

    const cycle: BillingCycle = billingCycle === 'YEARLY' ? BillingCycle.YEARLY : BillingCycle.MONTHLY;

    const now = new Date();
    const latestSub = gym.subscriptions[0];

    // Determine start date
    // Dates from the UI are calendar days ("2027-01-05") — read them as India days, not UTC midnight
    const parseDay = (v: unknown) => {
      const str = String(v);
      return /^\d{4}-\d{2}-\d{2}$/.test(str) ? new Date(`${str}T00:00:00+05:30`) : new Date(str);
    };
    const livePeriods = gym.subscriptions.filter((x: any) => ['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(x.status));

    let startDate: Date;
    let shiftMs = 0;
    if (customStart) {
      startDate = parseDay(customStart);
      // Picking the day a period ends means "right after it": snap to its exact end so they don't overlap by hours
      const sameDayEnd = livePeriods
        .map((x: any) => new Date(x.renewalDate))
        .filter((end: Date) => istDay(end) === istDay(startDate) && end > startDate)
        .sort((a: Date, b: Date) => b.getTime() - a.getTime())[0];
      if (sameDayEnd) {
        shiftMs = sameDayEnd.getTime() - startDate.getTime();
        startDate = sameDayEnd;
      } else if (istDay(startDate) === istDay(now) && startDate < now) {
        // "Today" means from now, not from midnight
        shiftMs = now.getTime() - startDate.getTime();
        startDate = now;
      }
    } else {
      // Early renewal continues from the current end date (no lost days).
      // Renewing during the grace period also continues from the end date, so grace days aren't free.
      // (An EXPIRED period — e.g. expired for non-payment — doesn't count: the gym restarts today.)
      const live = latestSub && ['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(latestSub.status);
      const continues = live && (new Date(latestSub.renewalDate) > now || latestSub.status === 'PAST_DUE');
      startDate = continues ? new Date(latestSub.renewalDate) : now;
    }

    // Determine renewal date
    let renewalDate: Date;
    if (customRenewal) {
      renewalDate = new Date(parseDay(customRenewal).getTime() + shiftMs);
    } else {
      renewalDate = new Date(startDate);
      if (cycle === BillingCycle.YEARLY) {
        renewalDate.setFullYear(renewalDate.getFullYear() + 1);
      } else {
        renewalDate.setMonth(renewalDate.getMonth() + 1);
      }
    }

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(renewalDate.getTime())) {
      throw new BadRequestError('Start or end date is invalid.');
    }
    if (renewalDate <= startDate) {
      throw new BadRequestError('End date must be after the start date.');
    }

    // A gym can't pay twice for the same days: the new period must not overlap any running/queued one.
    // (A grace-period period is closed by this renewal, so it doesn't count.)
    const overlap = await adminDB.gymSubscription.findFirst({
      where: {
        gymId,
        status: { in: [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL] },
        startDate: { lt: renewalDate },
        renewalDate: { gt: startDate },
      },
      include: { plan: { select: { name: true } } },
      orderBy: { renewalDate: 'desc' },
    });
    if (overlap) {
      const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
      throw new BadRequestError(
        `These dates overlap the ${overlap.plan.name} period (${fmt(overlap.startDate)} – ${fmt(overlap.renewalDate)}). Start on or after ${fmt(
          new Date(Math.max(...livePeriods.map((x: any) => new Date(x.renewalDate).getTime()))),
        )}.`,
      );
    }
    // Keep backdating sane: a renewal can start at most 30 days ago
    if (startDate.getTime() < Date.now() - 30 * 86_400_000) {
      throw new BadRequestError('The start date is more than 30 days ago. Pick a later date.');
    }

    const finalPrice = price !== undefined && price !== null && price !== ''
      ? Number(price)
      : (cycle === BillingCycle.YEARLY ? Number(plan.yearlyPrice) : Number(plan.monthlyPrice));
    if (!Number.isFinite(finalPrice) || finalPrice < 0 || Math.abs(finalPrice * 100 - Math.round(finalPrice * 100)) > 1e-6) {
      throw new BadRequestError('Price must be zero or a positive amount.');
    }

    // Optional "payment received now" — validated BEFORE anything is saved
    const payment = req.body?.payment && typeof req.body.payment === 'object' ? req.body.payment : null;
    if (payment) {
      if (toPaise(finalPrice) <= 0) throw new BadRequestError('This period is free — there is nothing to pay.');
      const clean = validatePayment(payment, { remainingPaise: toPaise(finalPrice), invoiceStatus: 'PENDING', subStatus: 'ACTIVE' });
      if (clean.reference) {
        const dup = await (adminDB as any).subscriptionPayment.findFirst({ where: { method: clean.method, reference: clean.reference } });
        if (dup) throw new BadRequestError(`Reference ${clean.reference} was already recorded (${dup.receiptNo}).`);
      }
    }

    const fullNotes = (notes ? String(notes).trim() : '') || `Renewal: ${plan.name} (${cycle})`;

    const newSub = await adminDB.$transaction(async (tx) => {
      // Create new active subscription record
      const created = await tx.gymSubscription.create({
        data: {
          gymId,
          planId: plan.id,
          billingCycle: cycle,
          price: finalPrice,
          status: GymSubscriptionStatus.ACTIVE,
          startDate,
          renewalDate,
          notes: fullNotes,
          createdById: (req as any).user?.id ?? null,
          ...(await newPeriodBilling(tx, { price: finalPrice, startDate })),
        },
        include: { gym: true, plan: true },
      });

      // The grace-period period is now replaced by this renewal
      if (latestSub && latestSub.status === 'PAST_DUE') {
        await tx.gymSubscription.update({ where: { id: latestSub.id }, data: { status: GymSubscriptionStatus.EXPIRED } });
      }

      // A paid renewal re-activates a suspended gym and converts a trial gym to a paying one
      if (gym.status === 'SUSPENDED' || gym.status === 'INACTIVE' || gym.status === 'TRIAL') {
        await tx.gym.update({
          where: { id: gym.id },
          data: { status: 'ACTIVE' },
        });
      }

      await tx.auditLog.create({
        data: {
          type: ActivityType.SUBSCRIPTION,
          action: `Renewed gym subscription: ${plan.name}`,
          details: `Gym ${gym.name} renewed to ${plan.name} (${cycle}) until ${renewalDate.toLocaleDateString()} for ₹${finalPrice}`,
          entityType: 'GymSubscription',
          entityId: created.id,
          gymId: gym.id,
        },
      });

      return formatSubscription(created);
    });

    clearEntitlementsCache();

    let recorded: any = null;
    if (payment) {
      const r = await recordPayment({ subscriptionId: newSub.id, input: payment, actorAdminId: (req as any).user?.id ?? null });
      recorded = paymentView(r.payment);
    }

    return res.status(200).json({
      status: true,
      message: recorded ? `Renewed and payment recorded · ${recorded.receiptNo}` : 'Renewed — invoice is pending payment',
      data: { ...newSub, payment: recorded },
    });
  } catch (error: any) {
    if (error instanceof BillingRuleError) return sendBillingError(res, error, 'Failed to renew subscription');
    LoggerInstance.error('SuperAdmin renew subscription error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : (error.statusCode || error.status || 500);

    return res.status(statusCode).json({
      status: false,
      message: error.message || 'Failed to renew subscription',
    });
  }
}

export default withSuperAdminAuth(handler);
