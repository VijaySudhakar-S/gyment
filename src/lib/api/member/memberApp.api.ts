/**
 * Member app API client. Keeps its own session (separate from staff logins on the same phone),
 * refreshes the token once on 401, and retries reads on a weak connection.
 */
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/config/env';
import type { ApiResponse } from '@/types/api';
import type {
  MemberHome,
  MemberInviteInfo,
  MemberLeaderboard,
  MemberLogEntry,
  MemberLoginResult,
  MemberMe,
  MemberPinHelp,
  MemberPlans,
  MemberProgressView,
  MemberSession,
  MemberWorkoutView,
} from '@/types/memberApp';

const TOKEN = 'gyment_member_token';
const REFRESH = 'gyment_member_refresh';
const USER = 'gyment_member_data';

export const memberSession = {
  token: () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN)),
  user: (): MemberSession['member'] | null => {
    if (typeof window === 'undefined') return null;
    try {
      return JSON.parse(localStorage.getItem(USER) || 'null');
    } catch {
      return null;
    }
  },
  save: (s: MemberSession) => {
    localStorage.setItem(TOKEN, s.token);
    localStorage.setItem(REFRESH, s.refreshToken);
    localStorage.setItem(USER, JSON.stringify(s.member));
  },
  clear: () => {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(REFRESH);
    localStorage.removeItem(USER);
    clearCache();
  },
};

/* ───────── offline: last loaded screens are kept on the phone ───────── */

const CACHE = 'gyment_mc:';
let offline = false;
const offlineListeners = new Set<() => void>();
const setOffline = (v: boolean) => {
  if (offline === v) return;
  offline = v;
  offlineListeners.forEach((l) => l());
};
/** For useSyncExternalStore: true while screens are showing saved (offline) data. */
export const offlineStore = {
  subscribe: (l: () => void) => {
    offlineListeners.add(l);
    return () => offlineListeners.delete(l);
  },
  get: () => offline,
};
function clearCache() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(CACHE)).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
const cacheKey = (key: string) => `${CACHE}${memberSession.user()?.id ?? ''}:${memberSession.user()?.gymId ?? ''}:${key}`;
/** The last saved answer for a screen (shown instantly while the fresh one loads). */
export function peekCache<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(cacheKey(key));
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
/** Reads go to the server; on success the answer is saved, with no internet the saved answer is shown. */
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const k = cacheKey(key);
  try {
    const v = await load();
    setOffline(false);
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* storage full — still fine online */
    }
    return v;
  } catch (e) {
    if ((e as { code?: string }).code === 'OFFLINE') {
      try {
        const saved = localStorage.getItem(k);
        if (saved) {
          setOffline(true);
          return JSON.parse(saved) as T;
        }
      } catch {
        /* fall through */
      }
    }
    throw e;
  }
}

const client = axios.create({ baseURL: env.apiUrl, timeout: 15000 });

client.interceptors.request.use((cfg) => {
  const t = memberSession.token();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

type RefreshResult = 'ok' | 'denied' | 'offline';
let refreshing: Promise<RefreshResult> | null = null;
/** 'offline' (no internet / server down) keeps the member signed in; only a real "no" signs them out. */
async function refresh(): Promise<RefreshResult> {
  const rt = typeof window === 'undefined' ? null : localStorage.getItem(REFRESH);
  if (!rt) return 'denied';
  try {
    const r = await axios.post<ApiResponse<MemberSession>>(`${env.apiUrl}/api/v1/member/auth/refresh`, { refreshToken: rt });
    if (r.data.data) {
      memberSession.save(r.data.data);
      return 'ok';
    }
    return 'denied';
  } catch (e) {
    const status = (e as AxiosError).response?.status;
    return status === 401 || status === 403 ? 'denied' : 'offline';
  }
}

client.interceptors.response.use(
  (r) => r,
  async (error: AxiosError<{ message?: string; field?: string | null; code?: string | null }>) => {
    const cfg = error.config as (InternalAxiosRequestConfig & { _retried?: boolean; _net?: number }) | undefined;
    if (!cfg) return Promise.reject(error);
    const isAuth = cfg.url?.includes('/member/auth/');
    if (error.response?.status === 401 && !cfg._retried && !isAuth) {
      cfg._retried = true;
      refreshing ??= refresh().finally(() => {
        refreshing = null;
      });
      const result = await refreshing;
      if (result === 'ok') return client(cfg);
      if (result === 'offline') return Promise.reject(Object.assign(new Error('No internet connection. Check your Wi-Fi or data.'), { field: null, code: 'OFFLINE' }));
      memberSession.clear();
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/member/login')) window.location.assign('/member/login');
    }
    // weak gym Wi-Fi: retry reads twice
    if (!error.response && !axios.isCancel(error) && (cfg.method ?? 'get') === 'get' && (cfg._net ?? 0) < 2) {
      cfg._net = (cfg._net ?? 0) + 1;
      await new Promise((r) => setTimeout(r, cfg._net === 1 ? 1000 : 2500));
      return client(cfg);
    }
    const offline = !error.response && !axios.isCancel(error);
    const msg = offline
      ? (cfg.method ?? 'get') === 'get'
        ? 'No internet connection. Check your Wi-Fi or data.'
        : 'Not saved — no internet connection. Please try again.'
      : error.response?.data?.message || 'Something went wrong. Please try again.';
    return Promise.reject(Object.assign(new Error(msg), { field: error.response?.data?.field ?? null, code: offline ? 'OFFLINE' : error.response?.data?.code ?? null }));
  },
);

const data = <T,>(p: Promise<{ data: ApiResponse<T> }>) => p.then((r) => r.data.data as T);

export const memberAppApi = {
  login: (phone: string, pin: string, gymId?: string) => data<MemberLoginResult>(client.post('/api/v1/member/auth/login', { phone, pin, gymId })),
  inviteInfo: (t: string) => data<MemberInviteInfo>(client.get('/api/v1/member/auth/invite', { params: { t } })),
  acceptInvite: (t: string, body: { pin: string; confirmPin?: string; newPin?: boolean }) => data<MemberSession>(client.post('/api/v1/member/auth/invite', { t, ...body })),
  home: () => cached('home', () => data<MemberHome>(client.get('/api/v1/member/home'))),
  checkIn: (qrToken: string) => data<{ checkInTime?: string }>(client.post('/api/v1/member/attendance/checkin', { qrToken })),
  workout: () => cached('workout', () => data<MemberWorkoutView>(client.get('/api/v1/member/workout'))),
  log: (body: { planId: string; exercise: string; sets?: number; reps?: string; weight?: string }) => data<MemberLogEntry>(client.post('/api/v1/member/workout/log', body)),
  unlog: (id: string) => data<{ id: string }>(client.delete('/api/v1/member/workout/log', { params: { id } })),
  progress: (month?: string) => cached(`progress:${month ?? ''}`, () => data<MemberProgressView>(client.get('/api/v1/member/progress', { params: { month } }))),
  addWeight: (weightKg: number) => data<{ weightKg: number }>(client.post('/api/v1/member/progress/weight', { weightKg })),
  removeWeight: (id: string) => data<{ id: string }>(client.delete('/api/v1/member/progress/weight', { params: { id } })),
  plans: () => cached('plans', () => data<MemberPlans>(client.get('/api/v1/member/plans'))),
  leaderboard: () => cached('ranks', () => data<MemberLeaderboard>(client.get('/api/v1/member/leaderboard'))),
  me: () => cached('me', () => data<MemberMe>(client.get('/api/v1/member/me'))),
  pinHelp: (phone: string) => data<MemberPinHelp[]>(client.post('/api/v1/member/auth/help', { phone })),
  updateMe: (body: { weeklyGoal?: number; hideFromLeaderboard?: boolean; weightGoalKg?: number | null }) => data<{ weeklyGoal?: number; hideFromLeaderboard?: boolean; weightGoalKg?: number | null }>(client.patch('/api/v1/member/me', body)),
  changePin: (body: { currentPin: string; pin: string; confirmPin: string }) => data<{ gyms: number }>(client.post('/api/v1/member/me/pin', body)),
  switchGym: (gymId: string) => data<MemberSession>(client.post('/api/v1/member/me/switch', { gymId })),
};
