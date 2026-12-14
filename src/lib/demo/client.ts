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
};

/** Saves the session and returns where that login starts. Only one demo login is signed in at a time. */
export function applyDemoSession(s: DemoSession): string {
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

/** Ends the demo on this device: signs every demo login out. */
export function closeDemo() {
  const gym = demoPass.gymId() ?? lastGym();
  demoPass.clear();
  if (tokenStorage.getUser<{ demo?: boolean }>()?.demo) tokenStorage.clearSession();
  if (gym && memberSession.user()?.gymId === gym) memberSession.clear();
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
