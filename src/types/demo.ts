/** The four logins a demo gym has. */
export type DemoRole = 'GYM_ADMIN' | 'FRONT_DESK' | 'TRAINER' | 'MEMBER';
export const DEMO_ROLES: DemoRole[] = ['GYM_ADMIN', 'FRONT_DESK', 'TRAINER', 'MEMBER'];

export interface DemoStaffUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
  gymId: string;
  gymName: string;
  gymCode: string;
  status: 'ACTIVE';
  demo: true;
}

export type DemoSession =
  | { kind: 'staff'; token: string; refreshtoken: string; user: DemoStaffUser }
  | { kind: 'member'; session: { token: string; refreshToken: string; member: { id: string; firstName: string; name: string; gymId: string; gymName: string } } };

/** What the partner app gets when it opens a demo. */
export interface DemoOpenResult {
  pass: string;
  gymName: string;
  session: DemoSession;
}

export interface DemoInfo {
  gymName: string;
  resetAt: string | null;
  people: Record<DemoRole, string>;
}

/** Super admin list. */
export interface DemoGymRow {
  id: string;
  name: string;
  createdAt: string;
  resetAt: string | null;
  partner: { id: string; name: string; code: string } | null;
}
