/**
 * Demo gyms are not customers: platform counts, revenue and the super admin's gym lists
 * leave them out. Cached briefly — demo gyms are created rarely.
 */
import { adminDB } from '@/lib/db/prisma';

const TTL = 60_000;
let cache: { at: number; ids: string[] } | null = null;

export async function demoGymIds(): Promise<string[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.ids;
  const rows = await adminDB.gym.findMany({ where: { meta: { path: ['demo'], equals: true } }, select: { id: true } });
  cache = { at: Date.now(), ids: rows.map((r) => r.id) };
  return cache.ids;
}

/** Call after creating or deleting a demo gym. */
export const clearDemoGymIds = () => {
  cache = null;
};

export async function isDemoGym(gymId: string) {
  const g = await adminDB.gym.findUnique({ where: { id: gymId }, select: { meta: true } });
  return (g?.meta as { demo?: boolean } | null)?.demo === true;
}

/** Super admin changes to a demo gym go through Partners → Demo gyms instead. */
export const DEMO_GYM_LOCKED = 'This is a partner’s demo gym. Manage it from Partners → Demo gyms.';
