import type { PermissionKey, StaffPermissions } from '@/constants/staffPermissions';

/** GET /gymadmin/settings/permissions — what the signed-in login may do. */
export interface MyPermissions {
  role: string;
  can: Record<PermissionKey, boolean>;
  discountMax: number | null;
  staff: StaffPermissions | null;
}

/** `'owner'` = things only the gym owner can ever do (not a switch). */
export type RestrictKey = PermissionKey | 'owner';
