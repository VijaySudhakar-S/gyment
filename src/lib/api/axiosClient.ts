import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { env } from '@/config/env';
import { tokenStorage } from '@/lib/auth/tokenStorage';

export const apiClient = axios.create({
  baseURL: env.apiUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach bearer token from centralized tokenStorage
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = tokenStorage.getToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response Interceptor: Transparent 401 token refresh queue & retry
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error: AxiosError<{ status?: boolean; message?: string; errors?: string[]; field?: string | null; code?: string | null }>) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    // Weak gym Wi-Fi: no response at all → retry reads twice (1s, 2.5s). Saves are never repeated
    // automatically (they could double up); the screen shows "Not saved — try again" instead.
    const cfg = originalRequest as InternalAxiosRequestConfig & { _netTries?: number };
    if (!error.response && !axios.isCancel(error) && (cfg.method ?? 'get').toLowerCase() === 'get' && (cfg._netTries ?? 0) < 2) {
      cfg._netTries = (cfg._netTries ?? 0) + 1;
      await new Promise((r) => setTimeout(r, cfg._netTries === 1 ? 1000 : 2500));
      return apiClient(cfg);
    }

    const isAuthEndpoint =
      originalRequest.url?.includes('/auth/login') ||
      originalRequest.url?.includes('/auth/refreshtoken') ||
      originalRequest.url?.includes('/auth/forgot-password') ||
      originalRequest.url?.includes('/auth/reset-password');

    // Handle token expiration with transparent background refresh
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return apiClient(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        const isSuperAdminRoute = window.location.pathname.startsWith('/super-admin');
        const loginUrl = isSuperAdminRoute ? '/super-admin/login' : '/login';
        if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
          window.location.href = loginUrl;
        }
        return Promise.reject(new Error('Session expired. Please log in again.'));
      }

      try {
        // Super admin and gym staff have separate refresh endpoints
        const storedUser = tokenStorage.getUser<{ role?: string }>();
        const isSuperAdmin = storedUser?.role === 'SUPER_ADMIN' || window.location.pathname.startsWith('/super-admin');
        const refreshPath = isSuperAdmin ? '/api/v1/superadmin/auth/refreshtoken' : '/api/v1/gym/auth/refreshtoken';
        const response = await axios.post(
          `${env.apiUrl}${refreshPath}`,
          { refreshToken },
          { headers: { 'Content-Type': 'application/json' } }
        );

        const newTokens = response.data?.data;
        if (!newTokens?.token) {
          throw new Error('Invalid token refresh response');
        }
        // keep the stored role in step if the owner changed it
        if (!isSuperAdmin && storedUser && newTokens.role && newTokens.role !== storedUser.role) {
          tokenStorage.setUser({ ...storedUser, role: newTokens.role });
        }

        tokenStorage.setToken(newTokens.token);
        if (newTokens.refreshtoken) {
          tokenStorage.setRefreshToken(newTokens.refreshtoken);
        }

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newTokens.token}`;
        }

        processQueue(null, newTokens.token);
        return apiClient(originalRequest);
      } catch (refreshErr) {
        processQueue(new Error('Session expired. Please log in again.'), null);
        tokenStorage.clearSession();
        const isSuperAdminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/super-admin');
        const loginUrl = isSuperAdminRoute ? '/super-admin/login' : '/login';
        if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
          window.location.href = loginUrl;
        }
        return Promise.reject(new Error('Session expired. Please log in again.'));
      } finally {
        isRefreshing = false;
      }
    }

    const errorData = error.response?.data;
    const offline = !error.response && !axios.isCancel(error);
    const errorMessage = offline
      ? (originalRequest.method ?? 'get').toLowerCase() === 'get'
        ? 'No internet connection. Check your Wi-Fi or data and try again.'
        : 'Not saved — no internet connection. Please try again.'
      : errorData?.message ||
        (errorData?.errors && errorData.errors.join(', ')) ||
        error.message ||
        'Something went wrong. Please try again.';

    // Keep the server's `field` so forms can show the error next to the right input
    return Promise.reject(Object.assign(new Error(errorMessage), { field: errorData?.field ?? null, code: offline ? 'OFFLINE' : errorData?.code ?? null, status: error.response?.status ?? null }));
  }
);

export default apiClient;
