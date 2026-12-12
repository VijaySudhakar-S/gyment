/* eslint-disable @typescript-eslint/no-explicit-any -- new PlatformConfig columns are loose until `generate:admin` is re-run */
import { adminDB } from '@loaders/prisma';
import type { SignupConfig } from '@/types/signup';

const DEFAULTS = { enabled: true, trialDays: 14, trialPlanId: null as string | null };

/** Super admin's self-signup settings, with safe defaults if the columns don't exist yet. */
export async function getSignupConfig(): Promise<SignupConfig> {
  // new columns may not exist until the migration runs → fall back to defaults
  const c: any = await (adminDB as any).platformConfig
    .findUnique({ where: { key: 'platform' }, select: { signupEnabled: true, trialDays: true, trialPlanId: true, supportPhone: true, platformName: true } })
    .catch(() => null);
  return {
    enabled: typeof c?.signupEnabled === 'boolean' ? c.signupEnabled : DEFAULTS.enabled,
    trialDays: Number.isInteger(c?.trialDays) && c.trialDays > 0 ? c.trialDays : DEFAULTS.trialDays,
    trialPlanId: c?.trialPlanId ?? DEFAULTS.trialPlanId,
    supportPhone: c?.supportPhone ?? '',
    platformName: c?.platformName ?? 'Gyment',
  };
}

/** The plan a new trial runs on: the chosen one, else the highest-priced active plan (so owners see everything). */
export async function trialPlan(planId: string | null) {
  if (planId) {
    const p = await adminDB.plan.findFirst({ where: { id: planId, isActive: true } });
    if (p) return p;
  }
  return adminDB.plan.findFirst({ where: { isActive: true }, orderBy: [{ monthlyPrice: 'desc' }, { sortOrder: 'desc' }] });
}
