/**
 * Dealer (partner) app API client. Its own session (separate from gym staff / member logins
 * on the same phone); refreshes the token once on 401.
 */
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/config/env';
import type { ApiResponse } from '@/types/api';
import type {
  DealerApplyRequest,
  DealerCommissionRow,
  DealerGymRow,
  DealerHome,
  DealerLeadRow,
  DealerPayoutRow,
  DealerPayoutSlip,
  DealerProfile,
  DealerSession,
} from '@/types/dealer';
import type { DemoOpenResult } from '@/types/demo';

const TOKEN = 'gyment_dealer_token';
const REFRESH = 'gyment_dealer_refresh';
const USER = 'gyment_dealer_data';

export const dealerSession = {
  token: () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN)),
  user: (): DealerSession['dealer'] | null => {
    if (typeof window === 'undefined') return null;
    try {
      return JSON.parse(localStorage.getItem(USER) || 'null');
    } catch {
      return null;
    }
  },
  save: (s: DealerSession) => {
    localStorage.setItem(TOKEN, s.token);
    localStorage.setItem(REFRESH, s.refreshToken);
    localStorage.setItem(USER, JSON.stringify(s.dealer));
  },
  clear: () => {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(REFRESH);
    localStorage.removeItem(USER);
  },
};

const client = axios.create({ baseURL: env.apiUrl, timeout: 15000 });
client.interceptors.request.use((cfg) => {
  const t = dealerSession.token();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

let refreshing: Promise<'ok' | 'denied' | 'offline'> | null = null;
async function refresh(): Promise<'ok' | 'denied' | 'offline'> {
  const rt = typeof window === 'undefined' ? null : localStorage.getItem(REFRESH);
  if (!rt) return 'denied';
  try {
    const r = await axios.post<ApiResponse<DealerSession>>(`${env.apiUrl}/api/v1/dealer/auth/refresh`, { refreshToken: rt });
    if (r.data.data) {
      dealerSession.save(r.data.data);
      return 'ok';
    }
    return 'denied';
  } catch (e) {
    const st = (e as AxiosError).response?.status;
    return st === 401 || st === 403 ? 'denied' : 'offline';
  }
}

client.interceptors.response.use(
  (r) => r,
  async (error: AxiosError<{ message?: string; field?: string | null; code?: string | null }>) => {
    const cfg = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    if (!cfg) return Promise.reject(error);
    const isAuth = cfg.url?.includes('/dealer/auth/');
    if (error.response?.status === 401 && !cfg._retried && !isAuth) {
      cfg._retried = true;
      refreshing ??= refresh().finally(() => {
        refreshing = null;
      });
      const r = await refreshing;
      if (r === 'ok') return client(cfg);
      if (r === 'denied') {
        dealerSession.clear();
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/dealer/login')) window.location.assign('/dealer/login');
      }
    }
    const offline = !error.response && !axios.isCancel(error);
    const msg = offline ? 'No internet connection. Check your Wi-Fi or data.' : error.response?.data?.message || 'Something went wrong. Please try again.';
    return Promise.reject(Object.assign(new Error(msg), { field: error.response?.data?.field ?? null, code: offline ? 'OFFLINE' : error.response?.data?.code ?? null }));
  },
);

const data = <T,>(p: Promise<{ data: ApiResponse<T> }>) => p.then((r) => r.data.data as T);

export interface DealerProgramInfo {
  enabled: boolean;
  rate1: number;
  rate2: number;
  rate3: number;
  tier2Gyms: number;
  tier3Gyms: number;
  bonus: number;
  holdDays: number;
  minPayout: number;
  months: number;
}

export const dealerApi = {
  program: () => data<DealerProgramInfo>(client.get('/api/v1/dealer/auth/apply')),
  apply: (body: DealerApplyRequest) => data<{ name: string }>(client.post('/api/v1/dealer/auth/apply', body)),
  login: (phone: string, pin: string) => data<DealerSession>(client.post('/api/v1/dealer/auth/login', { phone, pin })),
  checkCode: (c: string) => data<{ code: string; name: string }>(client.get('/api/v1/dealer/auth/code', { params: { c } })),
  home: () => data<DealerHome>(client.get('/api/v1/dealer/home')),
  gyms: () => data<DealerGymRow[]>(client.get('/api/v1/dealer/gyms')),
  earnings: (cursor?: string) =>
    data<{ items: DealerCommissionRow[]; nextCursor: string | null; payouts: DealerPayoutRow[] | null; totals: { pending: number; ready: number; paid: number } }>(
      client.get('/api/v1/dealer/earnings', { params: { cursor } }),
    ),
  profile: () => data<DealerProfile>(client.get('/api/v1/dealer/profile')),
  updateProfile: (body: Partial<Pick<DealerProfile, 'email' | 'area' | 'upiId' | 'pan'>>) => data<DealerProfile>(client.patch('/api/v1/dealer/profile', body)),
  changePin: (body: { currentPin: string; pin: string; confirmPin: string }) => data<{ ok: boolean }>(client.post('/api/v1/dealer/profile', body)),
  leads: () => data<DealerLeadRow[]>(client.get('/api/v1/dealer/leads')),
  saveLead: (body: Partial<DealerLeadRow> & { followUpOn?: string | null }, id?: string) =>
    data<DealerLeadRow>(id ? client.put(`/api/v1/dealer/leads/${id}`, body) : client.post('/api/v1/dealer/leads', body)),
  deleteLead: (id: string) => data<{ id: string }>(client.delete(`/api/v1/dealer/leads/${id}`)),
  payoutSlip: (id: string) => data<DealerPayoutSlip>(client.get('/api/v1/dealer/payout-slip', { params: { id } })),
  /** the first demo creates the partner's demo gym (can take ~30 s) */
  demo: (body: { gymName: string; ownerName?: string; phone?: string }) => data<DemoOpenResult>(client.post('/api/v1/dealer/demo', body, { timeout: 120_000 })),
};
