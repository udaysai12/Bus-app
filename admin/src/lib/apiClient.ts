import axios, { AxiosRequestConfig } from 'axios';

const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api/v1';

const TOKEN_KEY = 'lsd_admin_token';
const REFRESH_TOKEN_KEY = 'lsd_admin_refresh_token';
const USER_KEY = 'lsd_admin_user';

export interface AdminUserInfo {
  id?: string;
  email?: string;
  phone?: string;
  fullName?: string;
  role?: string;
  operatorId?: string | null;
}

interface RetryableConfig extends AxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string | null> | null = null;

export function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getAdminRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getAdminUser(): AdminUserInfo | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUserInfo;
  } catch {
    return null;
  }
}

export function setAdminUser(user: AdminUserInfo): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function setAdminToken(token: string, refreshToken?: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_KEY, token);
  if (refreshToken) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

export function clearAdminToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

async function refreshAdminAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const currentRefresh = getAdminRefreshToken();
  if (!currentRefresh) return null;

  if (!refreshPromise) {
    refreshPromise = axios
      .post(
        `${BASE_URL}/auth/refresh`,
        { refreshToken: currentRefresh },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 10000,
        }
      )
      .then((res) => {
        const tokens = res.data?.data?.tokens ?? res.data?.tokens;
        const nextAccess = tokens?.accessToken as string | undefined;
        const nextRefresh = tokens?.refreshToken as string | undefined;
        if (!nextAccess) {
          throw new Error('Refresh response missing access token');
        }
        setAdminToken(nextAccess, nextRefresh);
        return nextAccess;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

export async function logoutAdminSession(): Promise<void> {
  const token = getAdminToken();
  const refreshToken = getAdminRefreshToken();
  clearAdminToken();
  if (token) {
    try {
      await axios.post(
        `${BASE_URL}/auth/logout`,
        refreshToken ? { refreshToken } : {},
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          timeout: 3000,
        }
      );
    } catch {
      // Token already cleared locally; ignore network logout failures.
    }
  }
}

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = getAdminToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalRequest = err?.config as RetryableConfig | undefined;
    const status = err?.response?.status as number | undefined;
    const reqUrl = String(originalRequest?.url ?? '');
    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/refresh') ||
      reqUrl.includes('/auth/verify-otp');

    if (
      status === 401 &&
      typeof window !== 'undefined' &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint
    ) {
      originalRequest._retry = true;
      try {
        const newAccessToken = await refreshAdminAccessToken();
        if (newAccessToken) {
          originalRequest.headers = {
            ...(originalRequest.headers ?? {}),
            Authorization: `Bearer ${newAccessToken}`,
          };
          return apiClient(originalRequest);
        }
      } catch (refreshErr: unknown) {
        const refreshStatus = (refreshErr as { response?: { status?: number } })?.response
          ?.status;
        // Only force logout when refresh token itself is rejected (401/403) or missing;
        // preserve session on transient network/5xx errors.
        if (refreshStatus === 401 || refreshStatus === 403 || !getAdminRefreshToken()) {
          clearAdminToken();
          if (window.location.pathname !== '/login') {
            window.location.replace('/login');
          }
        }
        return Promise.reject(refreshErr);
      }

      clearAdminToken();
      if (window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }

    return Promise.reject(err);
  }
);
