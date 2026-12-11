/**
 * PLAN FEATURE REGISTRY (shared by client and server)
 *
 * Plans are stored in the database and edited by the Super Admin; this file
 * only defines WHICH features exist (each needs code that gates it).
 *
 * Stored shape on Plan.features:
 *   { enabledFeatures: Record<FeatureKey, boolean>, analyticsLevel, limits }
 * Older plans (19-key format) are converted on read by normalizePlanFeatures.
 */

export const VALID_FEATURE_KEYS = [
  'member_management',
  'membership_management',
  'attendance_front_desk',
  'member_app',
  'attendance_qr',
  'payments',
  'trainers',
  'trainer_workouts',
  'custom_branding',
  'member_streaks',
  'workout_logging',
  'member_progress',
  'member_leaderboard',
] as const;

export type FeatureKey = (typeof VALID_FEATURE_KEYS)[number];

/** A feature that only works when all the listed ones are on. */
export const FEATURE_DEPENDENCIES: Partial<Record<FeatureKey, FeatureKey[]>> = {
  attendance_qr: ['member_app'],
  trainer_workouts: ['trainers', 'member_app'],
  member_streaks: ['member_app'],
  workout_logging: ['trainer_workouts'],
  member_progress: ['member_app'],
  member_leaderboard: ['member_streaks'],
};

/** Core features every plan always has — not shown as switches. */
export const ALWAYS_ON: FeatureKey[] = ['member_management', 'membership_management', 'payments', 'attendance_front_desk'];

export const ANALYTICS_LEVELS = ['basic', 'moderate', 'advanced'] as const;
export type AnalyticsLevel = (typeof ANALYTICS_LEVELS)[number];

export const analyticsAtLeast = (level: AnalyticsLevel, required: AnalyticsLevel) =>
  ANALYTICS_LEVELS.indexOf(level) >= ANALYTICS_LEVELS.indexOf(required);

export const VALID_LIMIT_KEYS = ['Max Members', 'Max Receptionists', 'Max Admins', 'Max Trainers'] as const;
export type LimitKey = (typeof VALID_LIMIT_KEYS)[number];

export interface PlanFeatureSet {
  enabledFeatures: Record<FeatureKey, boolean>;
  analyticsLevel: AnalyticsLevel;
  limits: Partial<Record<LimitKey, string>>;
}

/* ------------------------------------------------------------------ */
/* Reading stored data (with legacy conversion)                        */
/* ------------------------------------------------------------------ */

const LEGACY_MAP: Record<FeatureKey, string[]> = {
  member_management: ['member_management'],
  membership_management: ['membership_management', 'custom_membership_plans', 'membership_expiry_alerts'],
  attendance_front_desk: ['attendance_management', 'attendance_front_desk'],
  member_app: ['member_app', 'multiple_attendance_methods'],
  attendance_qr: ['attendance_qr', 'multiple_attendance_methods'],
  payments: ['payments', 'payment_records', 'payment_history'],
  trainers: ['trainers', 'trainer_management'],
  trainer_workouts: ['trainer_workouts', 'trainer_member_assignment'],
  custom_branding: ['custom_branding', 'custom_gym_branding'],
  member_streaks: ['member_streaks'],
  workout_logging: ['workout_logging'],
  member_progress: ['member_progress'],
  member_leaderboard: ['member_leaderboard'],
};

function legacyAnalytics(f: Record<string, unknown>): AnalyticsLevel {
  if (f.advanced_dashboard_analytics || f.advanced_reports || f.membership_analytics) return 'advanced';
  if (f.revenue_analytics || f.attendance_analytics || f.basic_reports || f.csv_export) return 'moderate';
  return 'basic';
}

/** Applies dependency rules: a dependent feature is off if its parent is off. */
export function applyDependencies(features: Record<FeatureKey, boolean>): Record<FeatureKey, boolean> {
  const out = { ...features };
  for (const k of ALWAYS_ON) out[k] = true;
  for (const [child, parents] of Object.entries(FEATURE_DEPENDENCIES) as [FeatureKey, FeatureKey[]][]) {
    if (parents.some((p) => !out[p])) out[child] = false;
  }
  return out;
}

/** Converts any stored Plan.features value (new or legacy) into the current shape. */
export function normalizePlanFeatures(raw: unknown): PlanFeatureSet {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const stored = (obj.enabledFeatures && typeof obj.enabledFeatures === 'object' ? obj.enabledFeatures : {}) as Record<string, unknown>;

  const enabledFeatures = Object.fromEntries(
    VALID_FEATURE_KEYS.map((k) => [k, LEGACY_MAP[k].some((legacyKey) => Boolean(stored[legacyKey]))])
  ) as Record<FeatureKey, boolean>;

  const analyticsLevel: AnalyticsLevel = (ANALYTICS_LEVELS as readonly unknown[]).includes(obj.analyticsLevel)
    ? (obj.analyticsLevel as AnalyticsLevel)
    : legacyAnalytics(stored);

  const limits: Partial<Record<LimitKey, string>> = {};
  const rawLimits = (obj.limits && typeof obj.limits === 'object' ? obj.limits : {}) as Record<string, unknown>;
  for (const k of VALID_LIMIT_KEYS) {
    try {
      const v = normalizeLimitValue(k, rawLimits[k]);
      if (v !== null) limits[k] = v;
    } catch {
      /* ignore bad legacy values */
    }
  }

  const finalFeatures = applyDependencies(enabledFeatures);
  if (!finalFeatures.trainers) limits['Max Trainers'] = '0';
  if (!finalFeatures.attendance_front_desk) limits['Max Receptionists'] = '0';
  return { enabledFeatures: finalFeatures, analyticsLevel, limits };
}

/** Numeric limit, or null for unlimited/not set. */
export function limitNumber(limits: Partial<Record<LimitKey, string>>, key: LimitKey): number | null {
  const v = limits[key];
  if (!v || /^unlimited$/i.test(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* ------------------------------------------------------------------ */
/* Validation of incoming data                                         */
/* ------------------------------------------------------------------ */

function badRequest(message: string) {
  const err = Object.assign(new Error(message), { statusCode: 400 });
  return err;
}

/** A limit is "Unlimited" or a whole number ≥ 0. Empty values are dropped. */
export function normalizeLimitValue(key: string, raw: unknown): string | null {
  const v = String(raw ?? '').trim();
  if (!v) return null;
  if (/^unlimited$/i.test(v)) return 'Unlimited';
  if (/^\d+$/.test(v) && Number(v) <= 1_000_000) return String(Number(v));
  throw badRequest(`${key} must be a whole number or "Unlimited"`);
}

/** Strict boolean from JSON: only true/false are accepted ("false" is not truthy). */
export function parseBool(label: string, raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  throw badRequest(`${label} must be true or false`);
}

/** Validates a price: positive, at most 2 decimals, ≤ ₹1,00,00,000. */
export function parsePrice(label: string, raw: unknown): number {
  const n = Number(raw);
  if (raw === undefined || raw === null || raw === '' || !Number.isFinite(n) || n <= 0) {
    throw badRequest(`${label} must be greater than 0`);
  }
  if (n > 10_000_000) throw badRequest(`${label} is too large`);
  return Math.round(n * 100) / 100;
}

/** Validates a features payload from the Super Admin and returns the stored shape. */
export function sanitizeFeaturesPayload(
  features: Record<string, boolean> | undefined,
  limits: Record<string, string> | undefined,
  analyticsLevel?: unknown,
  /** Used when analyticsLevel is not sent, so saving features never resets it */
  previousLevel: AnalyticsLevel = 'basic'
): PlanFeatureSet {
  const enabled = Object.fromEntries(
    VALID_FEATURE_KEYS.map((k) => [k, Boolean(features && features[k])])
  ) as Record<FeatureKey, boolean>;

  if (analyticsLevel !== undefined && analyticsLevel !== null && !(ANALYTICS_LEVELS as readonly unknown[]).includes(analyticsLevel)) {
    throw badRequest('Analytics level must be Basic, Standard or Advanced');
  }

  const cleanLimits: Partial<Record<LimitKey, string>> = {};
  for (const key of VALID_LIMIT_KEYS) {
    if (limits && key in limits) {
      const v = normalizeLimitValue(key, limits[key]);
      if (v !== null) cleanLimits[key] = v;
    }
  }

  const enabledFeatures = applyDependencies(enabled);
  // No trainers feature => no trainer accounts allowed
  if (!enabledFeatures.trainers) cleanLimits['Max Trainers'] = '0';
  // No front desk => no receptionist accounts
  if (!enabledFeatures.attendance_front_desk) cleanLimits['Max Receptionists'] = '0';

  return {
    enabledFeatures,
    analyticsLevel: (analyticsLevel as AnalyticsLevel) || previousLevel,
    limits: cleanLimits,
  };
}

/** Recommended defaults for the three launch plans (used by the migration script). */
export const RECOMMENDED_PLANS: Record<string, PlanFeatureSet> = {
  starter: {
    enabledFeatures: {
      member_management: true, membership_management: true, attendance_front_desk: true,
      member_app: false, attendance_qr: false, payments: true, trainers: true,
      trainer_workouts: false, custom_branding: false,
      member_streaks: false, workout_logging: false, member_progress: false, member_leaderboard: false,
    },
    analyticsLevel: 'basic',
    limits: { 'Max Members': '100', 'Max Receptionists': '1', 'Max Trainers': '1', 'Max Admins': '1' },
  },
  growth: {
    enabledFeatures: {
      member_management: true, membership_management: true, attendance_front_desk: true,
      member_app: true, attendance_qr: true, payments: true, trainers: true,
      trainer_workouts: true, custom_branding: false,
      member_streaks: true, workout_logging: false, member_progress: false, member_leaderboard: false,
    },
    analyticsLevel: 'moderate',
    limits: { 'Max Members': '500', 'Max Receptionists': '3', 'Max Trainers': '5', 'Max Admins': '2' },
  },
  pro: {
    enabledFeatures: {
      member_management: true, membership_management: true, attendance_front_desk: true,
      member_app: true, attendance_qr: true, payments: true, trainers: true,
      trainer_workouts: true, custom_branding: true,
      member_streaks: true, workout_logging: true, member_progress: true, member_leaderboard: true,
    },
    analyticsLevel: 'advanced',
    limits: { 'Max Members': 'Unlimited', 'Max Receptionists': 'Unlimited', 'Max Trainers': 'Unlimited', 'Max Admins': 'Unlimited' },
  },
};
