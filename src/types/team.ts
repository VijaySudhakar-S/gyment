/**
 * Gym-admin "Team" domain: staff accounts and trainers.
 * Shared by the API routes (src/pages/api/v1/gymadmin/{staff,trainers}) and the UI.
 */

/* ── Shared ── */

export type AccountStatus = 'ACTIVE' | 'INACTIVE';

/** Paged list envelope used by the team endpoints. */
export interface PagedList<T, C = Record<string, number>> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  counts: C;
}

/** GET /staff/check-user — is there already a Gyment account with this email? */
export interface AccountCheck {
  exists: boolean;
  /** Already on this gym's team (any role) */
  inThisGym: boolean;
  /** Role in this gym when inThisGym */
  roleHere: StaffRoleKey | 'TRAINER' | null;
  name: string | null;
  phone: string | null;
}

/* ── Staff (gym admins + front desk) ── */

/** Login roles a gym admin can give. Trainers are managed on the Trainers page. */
export type StaffRoleKey = 'GYM_ADMIN' | 'RECEPTIONIST';

export interface StaffMember {
  id: string; // GymUser id
  userId: string;
  name: string;
  email: string;
  phone: string;
  role: StaffRoleKey;
  /** Free-text job title, e.g. "Manager" */
  designation: string | null;
  status: AccountStatus;
  isOwner: boolean;
  isYou: boolean;
  /** Password can only be reset here when the account belongs to this gym alone */
  canResetPassword: boolean;
  lastLogin: string | null;
  createdAt: string;
  /** admin who also works as a trainer (has a linked trainer profile) */
  coach?: boolean;
}

export interface StaffCounts {
  all: number;
  active: number;
  inactive: number;
  admins: number;
  frontDesk: number;
}

export interface StaffListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: 'all' | 'active' | 'inactive';
  role?: 'all' | StaffRoleKey;
}

export type StaffList = PagedList<StaffMember, StaffCounts>;

export interface CreateStaffPayload {
  name: string;
  email: string;
  phone: string;
  role: StaffRoleKey;
  designation?: string;
  /** Only for a brand-new account */
  password?: string;
  confirmPassword?: string;
}

export interface UpdateStaffPayload {
  name?: string;
  phone?: string;
  role?: StaffRoleKey;
  designation?: string | null;
  status?: AccountStatus;
}

export interface ResetPasswordPayload {
  password: string;
  confirmPassword: string;
}

/* ── Trainers ── */

export type TrainerStatusKey = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';

export interface TrainerItem {
  id: string; // tenant Trainer id
  userId: string | null;
  name: string;
  email: string | null;
  phone: string;
  specialization: string | null;
  bio: string | null;
  status: TrainerStatusKey;
  assignedMembersCount: number;
  canLogin: boolean;
  canResetPassword: boolean;
  /** a gym admin who also coaches (same login) */
  adminCoach: boolean;
  joinedDate: string;
}

/** Light shape for dropdowns (assign trainer to a member). */
export interface TrainerOption {
  id: string;
  name: string;
  specialization: string | null;
  status: TrainerStatusKey;
}

export interface TrainerCounts {
  all: number;
  active: number;
  onLeave: number;
  inactive: number;
}

export interface TrainerListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: 'all' | 'active' | 'on_leave' | 'inactive';
}

export type TrainerList = PagedList<TrainerItem, TrainerCounts>;

export interface CreateTrainerPayload {
  name: string;
  phone: string;
  email?: string;
  specialization?: string;
  bio?: string;
  password?: string;
  confirmPassword?: string;
}

export interface UpdateTrainerPayload {
  name?: string;
  phone?: string;
  email?: string | null;
  specialization?: string | null;
  bio?: string | null;
  status?: TrainerStatusKey;
}

/* ── Team (All tab): staff and trainers in one list ── */

export type TeamRow = { kind: 'trainer'; item: TrainerItem } | { kind: 'staff'; item: StaffMember };

export interface TeamCounts {
  all: number;
  active: number;
  inactive: number;
  trainers: number;
  frontDesk: number;
  admins: number;
}

export type TeamList = PagedList<TeamRow, TeamCounts>;

export interface TeamListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: 'all' | 'active' | 'inactive';
}
