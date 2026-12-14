import type { NextApiResponse } from 'next';
import type { AnalyticsLevel, FeatureKey, LimitKey, PlanFeatureSet } from '@/constants/planFeatures';
import { VALID_FEATURE_KEYS, analyticsAtLeast, limitNumber, normalizePlanFeatures } from '@/constants/planFeatures';
import { FEATURE_LABELS } from '@/data/plans';
import type { GymAuthRequest } from './withGymAuth';

export interface GymEntitlements extends PlanFeatureSet {
  planId: string;
  planName: string;
  subscriptionStatus: 'ACTIVE' | 'TRIAL' | 'PAST_DUE';
}

/*
 * Small in-process cache so every request doesn't hit the admin DB.
 * Plan edits take effect within CACHE_MS (or immediately via clearEntitlementsCache).
 */
const CACHE_MS = 30_000;
const cache = new Map<string, { at: number; value: GymEntitlements | null }>();

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export function clearEntitlementsCache(gymId?: string) {
  if (gymId) cache.delete(gymId);
  else cache.clear();
}

type EntitlementsLoader = (gymId: string) => Promise<GymEntitlements | null>;

/** Reads the gym's current ACTIVE/TRIAL subscription that hasn't passed its renewal date. */
const loadFromDatabase: EntitlementsLoader = async (gymId) => {
  const { adminDB } = await import('@/lib/db/prisma'); // lazy: keeps this module testable
  const sub = await adminDB.gymSubscription.findFirst({
    // Status alone isn't enough if the expiry cron hasn't run yet
    where: {
      gymId,
      // PAST_DUE = grace period: the gym keeps working until the daily job expires it
      OR: [
        { status: { in: ['ACTIVE', 'TRIAL'] }, renewalDate: { gte: startOfToday() }, startDate: { lte: new Date() } },
        { status: 'PAST_DUE' },
      ],
    },
    orderBy: { startDate: 'desc' },
    select: { status: true, plan: { select: { id: true, name: true, features: true } }, gym: { select: { meta: true } } },
  });
  // partners' demo gyms show every feature with no limits, whatever plan they sit on
  const demo = (sub?.gym.meta as { demo?: boolean } | null)?.demo === true;
  return sub
    ? {
        ...(demo ? demoFeatures() : normalizePlanFeatures(sub.plan.features)),
        planId: sub.plan.id,
        planName: sub.plan.name,
        subscriptionStatus: sub.status as 'ACTIVE' | 'TRIAL' | 'PAST_DUE',
      }
    : null;
};

/** Everything on, top analytics, no limits (demo gyms only). */
export function demoFeatures(): PlanFeatureSet {
  return { enabledFeatures: Object.fromEntries(VALID_FEATURE_KEYS.map((k) => [k, true])) as Record<FeatureKey, boolean>, analyticsLevel: 'advanced', limits: {} };
}

let loader: EntitlementsLoader = loadFromDatabase;

/** Test hook: replace the database loader (pass nothing to restore). */
export function __setEntitlementsLoader(fn?: EntitlementsLoader) {
  loader = fn || loadFromDatabase;
  cache.clear();
}

/** The gym's current plan rules, or null when it has no active/trial subscription. */
export async function getGymEntitlements(gymId: string): Promise<GymEntitlements | null> {
  const hit = cache.get(gymId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = await loader(gymId);
  cache.set(gymId, { at: Date.now(), value });
  return value;
}

type Handler = (req: GymAuthRequest, res: NextApiResponse) => unknown | Promise<unknown>;

interface LimitRule {
  /** Which limit to check, or a function deciding from the request (null = skip) */
  key: LimitKey | ((req: GymAuthRequest) => LimitKey | null);
  /** HTTP methods that create a new item (default POST) */
  methods?: string[];
  /** Current number of items counted against the limit */
  count: (req: GymAuthRequest, key: LimitKey) => Promise<number>;
  noun: string | ((key: LimitKey) => string);
}

interface FeatureOptions {
  feature?: FeatureKey | FeatureKey[];
  /** Only enforce `feature` for these methods (default: all) */
  featureMethods?: string[];
  analytics?: AnalyticsLevel;
  limit?: LimitRule;
}

const deny = (res: NextApiResponse, status: number, message: string, code: string) =>
  res.status(status).json({ status: false, code, message });

/**
 * Wraps a gym-admin handler (use inside withGymAuth) and enforces the gym's plan:
 * required features, minimum analytics level, and creation limits.
 */
export function withPlan(options: FeatureOptions, handler: Handler): Handler {
  return async (req, res) => {
    const gymId = req.user?.gymId;
    if (!gymId) return deny(res, 401, 'Unauthorized', 'UNAUTHORIZED');

    const ent = await getGymEntitlements(gymId);
    if (!ent) {
      return deny(res, 402, 'This gym has no active subscription. Please contact GYMENT support to renew.', 'NO_SUBSCRIPTION');
    }

    const featureApplies = !options.featureMethods || options.featureMethods.includes(req.method || '');
    const required = options.feature && featureApplies ? ([] as FeatureKey[]).concat(options.feature) : [];
    const missing = required.find((f) => !ent.enabledFeatures[f]);
    if (missing) {
      return deny(res, 403, `${FEATURE_LABELS[missing] || missing} isn't included in your ${ent.planName} plan.`, 'FEATURE_NOT_IN_PLAN');
    }

    if (options.analytics && !analyticsAtLeast(ent.analyticsLevel, options.analytics)) {
      return deny(res, 403, `These analytics need a plan with ${options.analytics} analytics.`, 'FEATURE_NOT_IN_PLAN');
    }

    const rule = options.limit;
    if (rule && (rule.methods || ['POST']).includes(req.method || '')) {
      const key = typeof rule.key === 'function' ? rule.key(req) : rule.key;
      if (key) {
        const max = limitNumber(ent.limits, key);
        if (max !== null) {
          const current = await rule.count(req, key);
          if (current >= max) {
            const noun = typeof rule.noun === 'function' ? rule.noun(key) : rule.noun;
            return deny(
              res,
              403,
              `Your ${ent.planName} plan allows up to ${max} ${noun}. Upgrade the plan to add more.`,
              'PLAN_LIMIT_REACHED'
            );
          }
        }
      }
    }

    return handler(req, res);
  };
}
