/**
 * What front-desk staff (RECEPTIONIST) may do. The gym owner (GYM_ADMIN) can always do everything.
 * Base abilities (check-in, view/add/edit members, collect dues, enquiries, view plans) are always on for the front desk.
 * The switches below are what the owner can turn on in Settings → Staff permissions.
 */
export const STAFF_PERMISSION_KEYS = [
  'members.delete',
  'members.manage', // freeze, free days, change plan, cancel a period
  'members.import',
  'payments.discount',
  'payments.view_all',
  'checkin.undo_any',
  'plans.edit',
  'trainers.view',
  'reports.view',
  'reports.export',
  'dashboard.money',
] as const;
export type StaffPermissionKey = (typeof STAFF_PERMISSION_KEYS)[number];

/** Always-on for the front desk (not switchable). */
export const BASE_KEYS = ['checkin', 'members.view', 'members.add', 'members.edit', 'payments.collect', 'enquiries', 'plans.view'] as const;
export type BaseKey = (typeof BASE_KEYS)[number];
export type PermissionKey = StaffPermissionKey | BaseKey;

export interface StaffPermissions {
  allow: Record<StaffPermissionKey, boolean>;
  /** largest discount (₹) front desk may give per member; 0 = no limit */
  discountMax: number;
  /** Trainer app switches (trainers only ever see members assigned to them). */
  trainer: { checkin: boolean; phone: boolean; health: boolean };
}

export const STRICT_PERMISSIONS: StaffPermissions = {
  allow: {
    'members.delete': false,
    'members.manage': false,
    'members.import': false,
    'payments.discount': false,
    'payments.view_all': true,
    'checkin.undo_any': false,
    'plans.edit': false,
    'trainers.view': true,
    'reports.view': false,
    'reports.export': false,
    'dashboard.money': true,
  },
  discountMax: 0,
  trainer: { checkin: false, phone: true, health: false },
};

export const TRUSTED_PERMISSIONS: StaffPermissions = {
  allow: { ...STRICT_PERMISSIONS.allow, 'members.manage': true, 'members.import': true, 'payments.discount': true, 'payments.view_all': true, 'checkin.undo_any': true, 'reports.view': true, 'dashboard.money': true },
  discountMax: 0,
  trainer: { checkin: false, phone: true, health: false },
};

/** Money access is always on for the front desk (not a switch); only the discount limit is set by the owner. */
const ALWAYS_ON: StaffPermissionKey[] = ['payments.view_all', 'dashboard.money'];

export const PERMISSION_GROUPS: { title: string; items: { key: StaffPermissionKey; label: string; hint: string }[] }[] = [
  {
    title: 'Members',
    items: [
      { key: 'members.manage', label: 'Freeze, give free days, change plan', hint: 'Change a member’s membership period.' },
      { key: 'members.delete', label: 'Delete members', hint: 'Removes the member and all their history.' },
      { key: 'members.import', label: 'Import members from Excel', hint: 'Add many members at once.' },
    ],
  },
  {
    title: 'Check-in',
    items: [{ key: 'checkin.undo_any', label: 'Undo any check-in', hint: 'Otherwise only today’s check-ins can be undone.' }],
  },
  {
    title: 'Plans, team & reports',
    items: [
      { key: 'plans.edit', label: 'Create and edit membership plans', hint: 'Prices and durations.' },
      { key: 'trainers.view', label: 'See trainers', hint: 'View the trainer list (never edit).' },
      { key: 'reports.view', label: 'See Analytics', hint: 'Trends, renewals, busy hours.' },
      { key: 'reports.export', label: 'Export to Excel', hint: 'Download member and payment lists.' },
    ],
  },
];

/** Merge stored values over the strict defaults (unknown keys ignored). */
export function cleanPermissions(raw: unknown): StaffPermissions {
  const o = raw && typeof raw === 'object' ? (raw as { allow?: Record<string, unknown>; discountMax?: unknown; trainer?: Record<string, unknown> }) : {};
  const allow = { ...STRICT_PERMISSIONS.allow };
  for (const k of STAFF_PERMISSION_KEYS) if (typeof o.allow?.[k] === 'boolean') allow[k] = o.allow[k] as boolean;
  for (const k of ALWAYS_ON) allow[k] = true;
  const max = Number(o.discountMax);
  return {
    allow,
    discountMax: Number.isFinite(max) && max >= 0 && max <= 1_000_000 ? Math.round(max) : STRICT_PERMISSIONS.discountMax,
    trainer: {
      checkin: o.trainer?.checkin === true,
      phone: o.trainer?.phone !== false,
      health: o.trainer?.health === true,
    },
  };
}

/** What a role can do, given the gym's front-desk settings. */
export function permissionsFor(role: string, staff: StaffPermissions): { can: Record<PermissionKey, boolean>; discountMax: number | null } {
  const all = [...BASE_KEYS, ...STAFF_PERMISSION_KEYS] as PermissionKey[];
  if (role === 'GYM_ADMIN') return { can: Object.fromEntries(all.map((k) => [k, true])) as Record<PermissionKey, boolean>, discountMax: null };
  if (role === 'RECEPTIONIST') {
    return {
      can: { ...(Object.fromEntries(BASE_KEYS.map((k) => [k, true])) as Record<BaseKey, boolean>), ...staff.allow },
      discountMax: staff.allow['payments.discount'] ? (staff.discountMax || null) : 0,
    };
  }
  // Trainers (and anything else) use the trainer app (/api/v1/trainer/*), which only shows
  // their assigned members — so they get nothing on the owner/front-desk endpoints.
  const can = Object.fromEntries(all.map((k) => [k, false])) as Record<PermissionKey, boolean>;
  return { can, discountMax: 0 };
}
