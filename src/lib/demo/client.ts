/**
 * Browser side of the demo: keeps the demo pass, switches between the four demo logins,
 * and opens the right app for each.
 */
import { env } from '@/config/env';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { memberSession } from '@/lib/api/member/memberApp.api';
import type { ApiResponse } from '@/types/api';
import type { DemoInfo, DemoRole, DemoSession } from '@/types/demo';

const PASS = 'gyment_demo_pass';

export const demoPass = {
  get: () => {
    if (typeof window === 'undefined') return null;
    try {
      return localStorage.getItem(PASS);
    } catch {
      return null;
    }
  },
  set: (p: string) => {
    try {
      localStorage.setItem(PASS, p);
    } catch {
      /* private mode: the demo still opens, switching just won't be remembered */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(PASS);
    } catch {
      /* ignore */
    }
  },
  /** The demo gym this pass opens (read from the pass; the server checks it properly). */
  gymId: (): string | null => {
    const p = demoPass.get();
    if (!p) return null;
    try {
      const body = JSON.parse(atob(p.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { gymId?: string; exp?: number };
      if (body.exp && body.exp * 1000 < Date.now()) return null;
      return body.gymId ?? null;
    } catch {
      return null;
    }
  },
};

async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${env.apiUrl}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => null)) as (ApiResponse<T> & { code?: string }) | null;
  if (!res.ok || !json?.status) {
    if (json?.code === 'DEMO_EXPIRED') demoPass.clear();
    throw Object.assign(new Error(json?.message || 'Something went wrong. Please try again.'), { code: json?.code });
  }
  return json.data as T;
}

export const demoApi = {
  info: () => post<DemoInfo>('/api/v1/demo/info', { pass: demoPass.get() }),
  switchTo: (role: DemoRole) => post<DemoSession>('/api/v1/demo/switch', { pass: demoPass.get(), role }),
  reset: () => post<{ ok: boolean }>('/api/v1/demo/reset', { pass: demoPass.get() }),
  share: () => post<{ url: string; hours: number }>('/api/v1/demo/share', { pass: demoPass.get() }),
};

const BACKUP_STAFF = 'gyment_demo_backup_staff';
const BACKUP_MEMBER = 'gyment_demo_backup_member';
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* ignore */
  }
};
const take = <T,>(k: string): T | null => {
  try {
    const v = localStorage.getItem(k);
    localStorage.removeItem(k);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
};

/**
 * Keeps a real login on this phone (e.g. a partner who also runs a gym) safe while the demo
 * uses the same storage. Put back by closeDemo().
 */
function backupRealLogins() {
  const staff = tokenStorage.getUser<{ demo?: boolean }>();
  const token = tokenStorage.getToken();
  if (staff && token && !staff.demo) save(BACKUP_STAFF, { token, refreshToken: tokenStorage.getRefreshToken(), user: staff });
  const member = memberSession.user();
  const mToken = memberSession.token();
  const demoGym = demoPass.gymId() ?? lastGym();
  if (member && mToken && member.gymId !== demoGym) {
    let refreshToken: string | null = null;
    try {
      refreshToken = localStorage.getItem('gyment_member_refresh');
    } catch {
      /* ignore */
    }
    if (refreshToken) save(BACKUP_MEMBER, { token: mToken, refreshToken, member });
  }
}

/** Saves the session and returns where that login starts. Only one demo login is signed in at a time. */
export function applyDemoSession(s: DemoSession): string {
  backupRealLogins();
  if (s.kind === 'member') {
    tokenStorage.clearSession();
    memberSession.clear();
    memberSession.save(s.session);
    return '/member';
  }
  memberSession.clear();
  tokenStorage.clearSession();
  tokenStorage.setSession({ token: s.token, refreshToken: s.refreshtoken, user: s.user });
  return s.user.role === 'TRAINER' ? '/trainer' : s.user.role === 'RECEPTIONIST' ? '/attendance' : '/dashboard';
}

/** Which demo login is open on this device right now. */
export function currentDemoRole(): DemoRole | null {
  const gym = demoPass.gymId();
  if (!gym) return null;
  const staff = tokenStorage.getUser<{ demo?: boolean; gymId?: string; role?: string }>();
  if (staff?.demo && staff.gymId === gym) return staff.role === 'RECEPTIONIST' ? 'FRONT_DESK' : staff.role === 'TRAINER' ? 'TRAINER' : 'GYM_ADMIN';
  if (memberSession.user()?.gymId === gym) return 'MEMBER';
  return null;
}

/** The sign-up page, filled in with the demo's gym details and the partner's code. */
export function trialUrl(info: DemoInfo) {
  const q = new URLSearchParams();
  if (info.trial.ref) q.set('ref', info.trial.ref);
  q.set('gym', info.gymName);
  if (info.trial.ownerName && info.trial.ownerName !== 'Owner') q.set('owner', info.trial.ownerName);
  if (info.trial.phone) q.set('phone', info.trial.phone);
  return `/signup?${q.toString()}`;
}

/** Ends the demo on this device: signs every demo login out and puts back any real login. */
export function closeDemo() {
  const gym = demoPass.gymId() ?? lastGym();
  demoPass.clear();
  if (tokenStorage.getUser<{ demo?: boolean }>()?.demo) tokenStorage.clearSession();
  if (gym && memberSession.user()?.gymId === gym) memberSession.clear();
  const staff = take<{ token: string; refreshToken: string | null; user: unknown }>(BACKUP_STAFF);
  if (staff && !tokenStorage.getToken()) tokenStorage.setSession({ token: staff.token, refreshToken: staff.refreshToken ?? undefined, user: staff.user });
  const member = take<{ token: string; refreshToken: string; member: { id: string; firstName: string; name: string; gymId: string; gymName: string } }>(BACKUP_MEMBER);
  if (member && !memberSession.token()) memberSession.save(member);
}
const lastGym = () => {
  try {
    return localStorage.getItem('gyment_demo_gym');
  } catch {
    return null;
  }
};
export const rememberDemoGym = (gymId: string) => {
  try {
    localStorage.setItem('gyment_demo_gym', gymId);
  } catch {
    /* ignore */
  }
};
