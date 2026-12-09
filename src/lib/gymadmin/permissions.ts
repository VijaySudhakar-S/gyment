/** Server-side permission checks for gym staff. Every gym-admin API route uses these. */
import type { TenantPrismaClient } from '@/lib/db/prisma';
import type { GymAuthRequest } from '@helpers/withGymAuth';
import { cleanPermissions, permissionsFor, type PermissionKey, type StaffPermissions } from '@/constants/staffPermissions';
import { readSetting, writeSetting } from '@/lib/gymadmin/settings/service';
import { TeamError } from '@/lib/gymadmin/http';

const KEY = 'staff_permissions';
const cache = new Map<TenantPrismaClient, { at: number; p: StaffPermissions }>();

export async function getStaffPermissions(db: TenantPrismaClient): Promise<StaffPermissions> {
  const hit = cache.get(db);
  if (hit && Date.now() - hit.at < 15_000) return hit.p;
  const p = cleanPermissions(await readSetting<Record<string, unknown>>(db, KEY, {}));
  cache.set(db, { at: Date.now(), p });
  return p;
}

export async function saveStaffPermissions(db: TenantPrismaClient, body: unknown) {
  const p = cleanPermissions(body);
  await writeSetting(db, KEY, p);
  cache.delete(db);
  return p;
}

export async function permsOf(req: GymAuthRequest) {
  return permissionsFor(req.user!.role, await getStaffPermissions(req.db!));
}

export async function can(req: GymAuthRequest, key: PermissionKey) {
  if (req.user!.role === 'GYM_ADMIN') return true;
  return (await permsOf(req)).can[key];
}

const NOT_ALLOWED: Partial<Record<PermissionKey, string>> = {
  'members.delete': 'delete members',
  'members.manage': 'freeze, add free days or change plans',
  'members.import': 'import members',
  'payments.discount': 'give discounts',
  'payments.view_all': 'see all payments',
  'checkin.undo_any': 'undo older check-ins',
  'plans.edit': 'change membership plans',
  'trainers.view': 'see trainers',
  'reports.view': 'see analytics',
  'reports.export': 'export data',
  'dashboard.money': 'see money totals',
  'payments.collect': 'collect payments',
  checkin: 'check members in',
  'members.add': 'add members',
  'members.edit': 'edit members',
  enquiries: 'manage enquiries',
};

/** Throws a friendly 403 when the logged-in staff member isn't allowed. */
export async function requirePermission(req: GymAuthRequest, key: PermissionKey) {
  if (await can(req, key)) return;
  throw new TeamError(`You don’t have permission to ${NOT_ALLOWED[key] ?? 'do this'}. Ask the gym owner to allow it in Settings → Staff permissions.`, 403, null, 'NO_PERMISSION');
}

/** Discount check: front desk may give up to the owner's limit. */
export async function requireDiscountAllowed(req: GymAuthRequest, discount: unknown) {
  const d = Number(discount ?? 0);
  if (!(d > 0) || req.user!.role === 'GYM_ADMIN') return;
  const p = await permsOf(req);
  if (!p.can['payments.discount']) throw new TeamError('You don’t have permission to give discounts. Ask the gym owner.', 403, 'discount', 'NO_PERMISSION');
  if (p.discountMax && d > p.discountMax) throw new TeamError(`You can give a discount of up to ₹${p.discountMax.toLocaleString('en-IN')}.`, 403, 'discount', 'NO_PERMISSION');
}

export const isOwner = (req: GymAuthRequest) => req.user!.role === 'GYM_ADMIN';

type Handler = (req: GymAuthRequest, res: import('next').NextApiResponse) => unknown | Promise<unknown>;

/**
 * Route wrapper: checks a permission (fixed, or picked from the request, e.g. by HTTP method).
 *   export default withGymAuth(withPermission((r) => (r.method === 'GET' ? 'members.view' : 'members.edit'), handler));
 */
export function withPermission(key: PermissionKey | ((req: GymAuthRequest) => PermissionKey | null), handler: Handler): Handler {
  return async (req, res) => {
    const k = typeof key === 'function' ? key(req) : key;
    if (k && !(await can(req, k))) {
      return res.status(403).json({ status: false, code: 'NO_PERMISSION', message: `You don’t have permission to ${NOT_ALLOWED[k] ?? 'do this'}. Ask the gym owner to allow it in Settings → Staff permissions.` });
    }
    return handler(req, res);
  };
}
