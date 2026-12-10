export type UserTypeCategory = 'SUPER_ADMIN' | 'GYM_USER';

export type GymRole = 'GYM_ADMIN' | 'RECEPTIONIST' | 'TRAINER';

export type UserSystemRole = 'SUPER_ADMIN' | GymRole;

export type UserRole = 'Super Admin' | 'Gym Owner' | 'Staff' | 'Trainer';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export interface UserItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  userType: UserTypeCategory;
  role: string;
  gymId: string | null;
  gymName: string | null;
  status: any;
  lastLogin: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export type User = UserItem;

export interface CreateSuperAdminPayload {
  userType: 'SUPER_ADMIN';
  name: string;
  email: string;
  phone: string;
  password?: string;
}

export interface CreateGymUserPayload {
  userType: 'GYM_USER';
  name: string;
  email: string;
  phone: string;
  gymId: string;
  role: GymRole;
  password?: string;
}

export type CreateUserPayload = CreateSuperAdminPayload | CreateGymUserPayload;

export interface UpdateUserPayload {
  name?: string;
  email?: string;
  phone?: string;
  status?: UserStatus;
  role?: GymRole;
  gymId?: string;
  /** The gym of the row being edited (a user can belong to several gyms) */
  membershipGymId?: string;
}

export interface UserFilterParams {
  search?: string;
  userType?: UserTypeCategory | '';
  role?: GymRole | 'SUPER_ADMIN' | 'UNASSIGNED' | '';
  gymId?: string;
  status?: UserStatus | '';
}

// Aliases for backend parity
export type UserResponseDTO = UserItem;
export type CreateUserDTO = CreateUserPayload;
export type CreateSuperAdminDTO = CreateSuperAdminPayload;
export type CreateGymUserDTO = CreateGymUserPayload;
export type UpdateUserDTO = UpdateUserPayload;
export type UserFilterDTO = UserFilterParams;

export type UserRoleCounts = Record<'ALL' | 'SUPER_ADMIN' | 'GYM_ADMIN' | 'RECEPTIONIST' | 'TRAINER' | 'UNASSIGNED', number>;

export interface UserListResponse {
  status: boolean;
  message: string;
  data: UserItem[];
  counts: UserRoleCounts;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** The signed-in gym user as kept in local storage after login. */
export type StoredUser = { name?: string; role?: string; gymName?: string; gym?: { name?: string } } | null;
