const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

// Strictly short-lived access token only. Refresh tokens NEVER enter JS or localStorage
// — they remain solely inside the backend-managed HttpOnly cookie.
export const TOKEN_KEY = 'campus360_access_token';

const NO_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

export interface AuthEventHandlers {
  onTokenRefreshed?: (token: string) => void;
  onAuthFailure?: () => void;
}

let authHandlers: AuthEventHandlers = {};
let inFlightRefresh: Promise<{ token: string | null; authFailed: boolean }> | null = null;
let authFailureNotified = false;

export const setAuthEventHandlers = (handlers: AuthEventHandlers) => {
  authHandlers = handlers;
};

export const resetApiAuthState = () => {
  inFlightRefresh = null;
  authFailureNotified = false;
};

export const getStoredToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = (token: string | null) => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
      authFailureNotified = false;
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
};

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status: number, code = 'ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiFetchOptions extends RequestInit {
  skipAuthRefresh?: boolean;
}

const isNoRefreshPath = (path: string): boolean => {
  const cleanPath = path.split('?')[0];
  return NO_REFRESH_PATHS.some((p) => cleanPath === p || cleanPath.startsWith(`${p}/`));
};

const notifyAuthFailureOnce = () => {
  if (authFailureNotified) return;
  authFailureNotified = true;
  setStoredToken(null);
  authHandlers.onAuthFailure?.();
};

const performRefresh = async (): Promise<{ token: string | null; authFailed: boolean }> => {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!res.ok) {
        return { token: null, authFailed: res.status === 401 || res.status === 403 };
      }

      const json = await res.json().catch(() => null);
      const nextToken = json?.data?.token;
      if (typeof nextToken !== 'string' || !nextToken) {
        return { token: null, authFailed: true };
      }

      setStoredToken(nextToken);
      authHandlers.onTokenRefreshed?.(nextToken);
      return { token: nextToken, authFailed: false };
    } catch {
      // Transient network error or page-navigation abort must not falsely log the user out
      return { token: null, authFailed: false };
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
};

/**
 * Single-flight refresh request using the HttpOnly refresh cookie.
 * Concurrent 401 responses share the exact same in-flight promise so only one
 * rotation hits POST /api/v1/auth/refresh at any given time.
 */
export const refreshAccessToken = async (): Promise<string | null> => {
  const result = await performRefresh();
  return result.token;
};

async function performRequest<T = unknown>(
  path: string,
  options: ApiFetchOptions,
  hasRetried: boolean
): Promise<{ data: T; message?: string; meta?: Record<string, unknown> }> {
  const { skipAuthRefresh = false, ...fetchOptions } = options;
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...fetchOptions,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && !skipAuthRefresh && !hasRetried && !isNoRefreshPath(path)) {
    const refreshResult = await performRefresh();
    if (refreshResult.token) {
      return performRequest<T>(path, options, true);
    }
    if (refreshResult.authFailed) {
      notifyAuthFailureOnce();
    }
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errObj = json?.error;
    throw new ApiError(
      errObj?.message || json?.message || `Request failed (${res.status})`,
      res.status,
      errObj?.code || 'REQUEST_FAILED',
      errObj?.details
    );
  }
  return {
    data: json.data as T,
    message: json.message,
    meta: json.meta,
  };
}

export async function apiFetch<T = unknown>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<{ data: T; message?: string; meta?: Record<string, unknown> }> {
  return performRequest<T>(path, options, false);
}

export const api = {
  get: <T = unknown>(path: string, options?: ApiFetchOptions) =>
    apiFetch<T>(path, { ...options, method: 'GET' }),
  post: <T = unknown>(path: string, body?: unknown, options?: ApiFetchOptions) =>
    apiFetch<T>(path, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    }),
  patch: <T = unknown>(path: string, body?: unknown, options?: ApiFetchOptions) =>
    apiFetch<T>(path, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    }),
  del: <T = unknown>(path: string, options?: ApiFetchOptions) =>
    apiFetch<T>(path, { ...options, method: 'DELETE' }),
};
