/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma include payloads are formatted loosely here */
import type { NextApiResponse } from 'next';
import crypto from 'crypto';
import { clearEntitlementsCache } from '@helpers/entitlements';
import LoggerInstance from '@loaders/logger';
import { adminDB, createAndMigrateNewSchema } from '@loaders/prisma';
import { GymStatus, BillingCycle, GymRole, GymSubscriptionStatus } from '@adminDB/index';
import { GYM_TENANT } from '@responseMessages/superadmin';
import { HttpError, BadRequestError, ConflictError, NotFoundError } from '@errors/index';
import { hashPassword } from '@helpers/index';
import { withSuperAdminAuth, SuperAdminAuthRequest } from '@helpers/withSuperAdminAuth';
import { GymResponseDTO } from '@interface/gym';
import { newPeriodBilling, recordPayment, getBillingConfig } from '@/lib/billing/service';
import { BillingRuleError, billingFlag, istDay, toPaise, validatePayment } from '@/lib/billing/rules';
import { sendBillingError } from '@/lib/billing/http';
import { GymInputError, gymCodeFrom, periodEnd, phoneVariants, schemaNameFor, validateCreateGym } from '@/lib/gyms/validate';
import { demoGymIds } from '@/lib/demo/ids';

const LIVE = [GymSubscriptionStatus.ACTIVE, GymSubscriptionStatus.TRIAL, GymSubscriptionStatus.PAST_DUE];

/** The period the gym is on today (live + started), else the latest non-cancelled one. */
function currentSub(subs: any[] = []) {
  const now = Date.now();
  const live = subs.filter((s) => LIVE.includes(s.status));
  return (
    live.find((s) => new Date(s.startDate).getTime() <= now) ??
    live[0] ??
    subs.find((s) => s.status !== GymSubscriptionStatus.CANCELLED) ??
    null
  );
}

function formatGym(gym: any): GymResponseDTO {
  const sub = currentSub(gym.subscriptions);
  const primaryGymUser = gym.users?.length ? gym.users.find((u: any) => u.isPrimary) || gym.users[0] : null;
  const admin = primaryGymUser?.user || null;

  return {
    id: gym.id,
    code: gym.code,
    schemaName: gym.schemaName,
    selfSignup: (gym.meta as { source?: string } | null)?.source === 'self_signup',
    name: gym.name,
    location: gym.location,
    address: gym.address ?? null,
    city: gym.city ?? null,
    state: gym.state ?? null,
    country: gym.country ?? 'India',
    pincode: gym.pincode ?? null,
    contactEmail: gym.contactEmail ?? admin?.email ?? null,
    contactPhone: gym.contactPhone ?? admin?.phone ?? null,
    ownerName: gym.ownerName ?? admin?.name ?? null,
    ownerPhone: gym.ownerPhone ?? admin?.phone ?? null,
    status: gym.status,
    activeSubscription: sub
      ? {
          id: sub.id,
          planId: sub.planId,
          planName: sub.plan?.name || '',
          billingCycle: sub.billingCycle,
          status: sub.status,
          price: Number(sub.price),
          listPrice: Number(sub.billingCycle === 'YEARLY' ? sub.plan?.yearlyPrice ?? sub.price : sub.plan?.monthlyPrice ?? sub.price),
          startDate: sub.startDate,
          renewalDate: sub.renewalDate,
        }
      : null,
    primaryAdmin: admin ? { id: admin.id, name: admin.name, email: admin.email, phone: admin.phone ?? null } : null,
    createdAt: gym.createdAt,
    updatedAt: gym.updatedAt,
  };
}

const gymInclude = {
  subscriptions: {
    where: { status: { not: GymSubscriptionStatus.CANCELLED } },
    include: { plan: true },
    orderBy: { startDate: 'desc' as const },
    take: 3,
  },
  users: { where: { role: GymRole.GYM_ADMIN }, include: { user: true } },
};

async function handler(req: SuperAdminAuthRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET':
      return handleGetAll(req, res);
    case 'POST':
      return handleCreate(req, res);
    default:
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  }
}

/* ------------------------------------------------------------------ */
/* GET — every gym with its current plan and billing state             */
/* ------------------------------------------------------------------ */
async function handleGetAll(req: SuperAdminAuthRequest, res: NextApiResponse) {
  try {
    const search = String(req.query.search ?? '').trim();
    const statusQ = String(req.query.status ?? '').toUpperCase();
    const planQ = String(req.query.planId ?? '');
    const paymentQ = String(req.query.payment ?? '').toUpperCase();

    // partners' demo gyms live under Partners → Demo gyms
    const where: any = { id: { notIn: await demoGymIds() } };
    if (search) {
      const digits = search.replace(/\D/g, '');
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
        { ownerName: { contains: search, mode: 'insensitive' } },
        { contactEmail: { contains: search, mode: 'insensitive' } },
        ...(digits.length >= 4 ? [{ contactPhone: { contains: digits } }] : []),
      ];
    }

    const [gyms, unpaid, cfg] = await Promise.all([
      adminDB.gym.findMany({ where, include: gymInclude, orderBy: { createdAt: 'desc' } }),
      (adminDB as any).gymSubscription.groupBy({
        by: ['gymId'],
        where: { paymentStatus: { in: ['PENDING', 'PARTIAL'] }, status: { not: 'CANCELLED' } },
        _sum: { price: true, amountPaid: true },
        _min: { dueDate: true },
      }),
      getBillingConfig(),
    ]);
    const dueByGym = new Map<string, { due: number; oldest: Date | null }>(
      unpaid.map((u: any) => [u.gymId, { due: Math.max(0, Number(u._sum.price ?? 0) - Number(u._sum.amountPaid ?? 0)), oldest: u._min.dueDate }]),
    );
    const today = istDay(new Date());

    const rows = gyms.map((g: any) => {
      const base = formatGym(g);
      const sub = currentSub(g.subscriptions);
      const liveEnds = g.subscriptions.filter((s: any) => LIVE.includes(s.status)).map((s: any) => new Date(s.renewalDate).getTime());
      const d = dueByGym.get(g.id);
      const flag = sub
        ? billingFlag(
            {
              price: Number(sub.price),
              paymentStatus: sub.paymentStatus ?? 'PAID',
              status: sub.status,
              renewalDate: sub.renewalDate,
              dueDate: sub.dueDate,
              startDate: sub.startDate,
              hasNextPeriod: Math.max(0, ...liveEnds) > new Date(sub.renewalDate).getTime(),
            },
            today,
            cfg.dueSoonDays,
          )
        : null;
      const overdue = !!d?.oldest && istDay(d.oldest) < today;
      return {
        ...base,
        billing: {
          // Money owed anywhere (e.g. a queued renewal) outranks "Paid" on the current period
          flag: overdue ? 'OVERDUE' : d && d.due > 0 && (flag === 'PAID' || flag === 'FREE' || flag === 'WAIVED' || flag === 'DUE_SOON') ? 'PENDING' : flag,
          amountDue: d ? Math.round(d.due * 100) / 100 : 0,
          subscriptionId: sub?.id ?? null,
          inGrace: sub?.status === 'PAST_DUE',
          trialEndsOn: sub?.status === 'TRIAL' ? new Date(sub.renewalDate).toISOString() : null,
        },
      };
    });

    // Tab counts reflect the search, not the other filters
    const counts = {
      ALL: rows.length,
      ACTIVE: rows.filter((r) => r.status === 'ACTIVE').length,
      TRIAL: rows.filter((r) => r.status === 'TRIAL').length,
      GRACE: rows.filter((r) => r.billing.inGrace).length,
      SUSPENDED: rows.filter((r) => r.status === 'SUSPENDED').length,
      INACTIVE: rows.filter((r) => r.status === 'INACTIVE').length,
    };

    const filtered = rows.filter((r) => {
      if (statusQ === 'GRACE' ? !r.billing.inGrace : statusQ && statusQ !== 'ALL' && r.status !== statusQ) return false;
      if (planQ && r.activeSubscription?.planId !== planQ) return false;
      if (paymentQ === 'OVERDUE' && r.billing.flag !== 'OVERDUE') return false;
      if (paymentQ === 'UNPAID' && !(r.billing.amountDue > 0)) return false;
      if (paymentQ === 'PAID' && r.billing.amountDue > 0) return false;
      return true;
    });

    const wantsPaging = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const data = wantsPaging ? filtered.slice((page - 1) * limit, page * limit) : filtered;

    return res.status(200).json({
      status: true,
      message: GYM_TENANT.SUCCESS.LISTED,
      data,
      counts,
      pagination: wantsPaging
        ? { page, limit, total: filtered.length, totalPages: Math.ceil(filtered.length / limit), hasNext: page * limit < filtered.length, hasPrev: page > 1 }
        : undefined,
    });
  } catch (error: any) {
    LoggerInstance.error('SuperAdmin getAll gyms error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : error.statusCode || error.status || 500;
    return res.status(statusCode).json({ status: false, message: error.message || 'Failed to fetch gyms' });
  }
}

/* ------------------------------------------------------------------ */
/* POST — create gym + owner account + first billing period            */
/* ------------------------------------------------------------------ */
async function handleCreate(req: SuperAdminAuthRequest, res: NextApiResponse) {
  try {
    const input = validateCreateGym(req.body || {});
    const actorAdminId = req.user?.id ?? null;

    const plan = await adminDB.plan.findFirst({
      where: { OR: [{ id: input.planId }, { name: { equals: input.planId, mode: 'insensitive' } }] },
    });
    if (!plan) throw new NotFoundError('The selected plan was not found');
    if (!plan.isActive) throw new BadRequestError(`The ${plan.name} plan is disabled. Enable it on the Plans page or choose another plan.`);

    const cycle = input.cycle === 'YEARLY' ? BillingCycle.YEARLY : BillingCycle.MONTHLY;
    const listPrice = Number(cycle === BillingCycle.YEARLY ? plan.yearlyPrice : plan.monthlyPrice);
    const price = input.mode === 'TRIAL' ? 0 : input.price ?? listPrice;

    // Payment received at signup — validated before anything is written
    const payment = input.mode === 'PAID' && req.body?.payment && typeof req.body.payment === 'object' ? req.body.payment : null;
    if (payment) {
      if (toPaise(price) <= 0) throw new BadRequestError('This plan is free — there is nothing to pay.');
      const clean = validatePayment(payment, { remainingPaise: toPaise(price), invoiceStatus: 'PENDING', subStatus: 'ACTIVE' });
      if (clean.reference) {
        const dup = await (adminDB as any).subscriptionPayment.findFirst({ where: { method: clean.method, reference: clean.reference } });
        if (dup) throw new ConflictError(`Reference ${clean.reference} was already recorded (${dup.receiptNo}).`);
      }
    }

    // Existing owner account? Email decides; a phone owned by someone else is a conflict.
    const variants = phoneVariants(input.adminPhone);
    const [byEmail, byPhone] = await Promise.all([
      adminDB.user.findFirst({ where: { email: { equals: input.adminEmail, mode: 'insensitive' } }, include: { gymMemberships: true } }),
      adminDB.user.findFirst({ where: { phone: { in: variants } } }),
    ]);
    if (byPhone && (!byEmail || byPhone.id !== byEmail.id)) {
      throw new ConflictError(`This mobile number belongs to another account (${byPhone.email}). Use that email to link, or a different number.`);
    }
    if (byEmail && byEmail.status !== 'ACTIVE') {
      throw new ConflictError(`The account ${byEmail.email} is ${String(byEmail.status).toLowerCase()}. Re-activate it on the Users page first.`);
    }
    const linking = !!byEmail;

    // Unique code + schema name; retry on the (rare) collision instead of failing
    const gymId = crypto.randomUUID();
    let gymCode = '';
    let schemaName = '';
    for (let attempt = 0; attempt < 6; attempt++) {
      gymCode = gymCodeFrom(crypto.randomBytes(6));
      schemaName = schemaNameFor(input.name, new Date(), crypto.randomInt(0, 10000));
      const taken = await adminDB.gym.findFirst({ where: { OR: [{ code: gymCode }, { schemaName }] }, select: { id: true } });
      const schemaExists: { n: number }[] = await adminDB.$queryRawUnsafe(
        `SELECT 1 AS n FROM information_schema.schemata WHERE schema_name = $1`,
        schemaName,
      );
      if (!taken && schemaExists.length === 0) break;
      if (attempt === 5) throw new ConflictError(GYM_TENANT.ERROR.CODE_EXISTS);
    }

    const rawPassword = linking ? null : input.password ?? crypto.randomBytes(6).toString('base64url');
    const passwordHash = linking ? null : await hashPassword(rawPassword!);

    const startDate = new Date();
    const renewalDate = periodEnd(startDate, input.mode, cycle, input.trialDays);
    const trial = input.mode === 'TRIAL';

    const created = await adminDB.$transaction(async (tx) => {
      const gym = await tx.gym.create({
        data: {
          id: gymId,
          code: gymCode,
          schemaName,
          name: input.name,
          location: input.location,
          address: input.address,
          city: input.city,
          state: input.state,
          pincode: input.pincode,
          contactEmail: input.adminEmail,
          contactPhone: input.adminPhone,
          ownerName: input.adminName,
          ownerPhone: input.adminPhone,
          status: trial ? GymStatus.TRIAL : GymStatus.ACTIVE,
        },
      });

      let userId: string;
      if (linking) {
        userId = byEmail!.id;
      } else {
        const u = await tx.user.create({
          data: { name: input.adminName, email: input.adminEmail, phone: input.adminPhone, passwordHash: passwordHash!, status: 'ACTIVE' },
        });
        userId = u.id;
      }

      await tx.gymUser.create({
        data: { gymId: gym.id, userId, role: GymRole.GYM_ADMIN, status: 'ACTIVE', isPrimary: !linking },
      });

      const sub = await tx.gymSubscription.create({
        data: {
          gymId: gym.id,
          planId: plan.id,
          billingCycle: cycle,
          status: trial ? GymSubscriptionStatus.TRIAL : GymSubscriptionStatus.ACTIVE,
          startDate,
          renewalDate,
          price,
          notes: trial ? `${input.trialDays}-day free trial` : input.price !== null && input.price !== listPrice ? `Custom price (list ₹${listPrice})` : null,
          createdById: actorAdminId,
          ...(await newPeriodBilling(tx, { price, startDate, trial })),
        },
      });
      return { gym, sub, userId };
    });

    // Provision the gym's own database. If this fails, undo everything — a gym without a database is unusable.
    try {
      await createAndMigrateNewSchema(schemaName);
    } catch (schemaErr: any) {
      LoggerInstance.error(`Provisioning '${schemaName}' failed, rolling back: %o`, schemaErr?.message || schemaErr);
      await adminDB.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE;`).catch(() => undefined);
      await adminDB.gym.delete({ where: { id: created.gym.id } }).catch(() => undefined);
      if (!linking) await adminDB.user.delete({ where: { id: created.userId } }).catch(() => undefined);
      return res.status(500).json({ status: false, message: 'Could not set up the gym’s database. Nothing was saved — please try again.' });
    }

    let receipt: any = null;
    let paymentWarning: string | null = null;
    if (payment) {
      try {
        const r = await recordPayment({ subscriptionId: created.sub.id, input: payment, actorAdminId });
        receipt = { receiptNo: r.payment.receiptNo, amount: Number(r.payment.amount), paymentStatus: r.state.paymentStatus };
      } catch (e: any) {
        // Gym is created; the invoice simply stays pending
        paymentWarning = `Gym created, but the payment wasn’t recorded: ${e?.message || 'unknown error'}. Record it from Subscriptions.`;
      }
    }

    await adminDB.auditLog.create({
      data: {
        type: 'CREATE',
        action: `Gym created: ${input.name}`,
        details: `${plan.name} · ${trial ? `${input.trialDays}-day trial` : `${cycle.toLowerCase()} ₹${price}`}${linking ? ` · linked to ${input.adminEmail}` : ''}`,
        entityType: 'Gym',
        entityId: created.gym.id,
        gymId: created.gym.id,
        actorAdminId,
        metadata: { schema: schemaName, planId: plan.id },
      },
    });

    const full = await adminDB.gym.findUnique({ where: { id: created.gym.id }, include: gymInclude });
    clearEntitlementsCache();

    return res.status(201).json({
      status: true,
      message: GYM_TENANT.SUCCESS.CREATED,
      data: {
        ...formatGym(full),
        generatedPassword: rawPassword,
        linkedToExistingAccount: linking,
        existingAccountEmail: linking ? byEmail!.email : null,
        totalGymsForAdmin: linking ? (byEmail!.gymMemberships?.length ?? 0) + 1 : 1,
        invoice: {
          subscriptionId: created.sub.id,
          invoiceNo: (created.sub as any).invoiceNo ?? null,
          price,
          trialEndsOn: trial ? renewalDate.toISOString() : null,
        },
        receipt,
        paymentWarning,
      },
    });
  } catch (error: any) {
    if (error instanceof GymInputError) return res.status(400).json({ status: false, message: error.message, field: error.field ?? null });
    if (error instanceof BillingRuleError) return sendBillingError(res, error, 'Failed to create gym');
    LoggerInstance.error('SuperAdmin create gym error: %o', error?.message || error);
    const statusCode = error instanceof HttpError ? error.httpCode : error.statusCode || error.status || 500;
    return res.status(statusCode).json({ status: false, message: error.message || 'Failed to create gym' });
  }
}

export default withSuperAdminAuth(handler);
