import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  api,
  ApiError,
  getStoredToken,
  resetApiAuthState,
  setAuthEventHandlers,
  setStoredToken,
} from '../services/api';
import { AuthProvider, useAuth } from '../context/AuthContext';

const jsonRes = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe('Frontend Single-Flight Refresh-Session Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    resetApiAuthState();
    setAuthEventHandlers({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('refreshes access token on 401, includes credentials, updates token, and retries original request once', async () => {
    setStoredToken('expired-access-token');
    const refreshedSpy = vi.fn();
    setAuthEventHandlers({ onTokenRefreshed: refreshedSpy });

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(init?.credentials).toBe('include');
      const auth = (init?.headers as Record<string, string>)?.Authorization;

      if (url.endsWith('/auth/refresh')) {
        return jsonRes(200, { success: true, data: { token: 'fresh-access-token' } });
      }
      if (url.endsWith('/dashboard')) {
        if (auth === 'Bearer expired-access-token') {
          return jsonRes(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } });
        }
        if (auth === 'Bearer fresh-access-token') {
          return jsonRes(200, { success: true, data: { role: 'STUDENT' } });
        }
      }
      return jsonRes(500, {});
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await api.get<{ role: string }>('/dashboard');
    expect(res.data.role).toBe('STUDENT');
    expect(getStoredToken()).toBe('fresh-access-token');
    expect(refreshedSpy).toHaveBeenCalledWith('fresh-access-token');
    expect(localStorage.getItem('campus360_refresh')).toBeNull();
    expect(fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/auth/refresh')).length).toBe(1);
  });

  it('coalesces concurrent 401 responses into a single refresh request', async () => {
    setStoredToken('stale-token');
    let refreshCalls = 0;

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const auth = (init?.headers as Record<string, string>)?.Authorization;
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 25));
        return jsonRes(200, { success: true, data: { token: 'rotated-token' } });
      }
      if (auth === 'Bearer stale-token') {
        return jsonRes(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } });
      }
      return jsonRes(200, { success: true, data: { ok: url } });
    });
    vi.stubGlobal('fetch', fetchMock);

    const [r1, r2, r3] = await Promise.all([
      api.get('/courses'),
      api.get('/events'),
      api.get('/projects'),
    ]);

    expect(refreshCalls).toBe(1);
    expect(r1.data).toBeTruthy();
    expect(r2.data).toBeTruthy();
    expect(r3.data).toBeTruthy();
    expect(getStoredToken()).toBe('rotated-token');
  });

  it('never retries /auth/refresh itself or creates infinite retry loops', async () => {
    setStoredToken('bad-token');
    const failureSpy = vi.fn();
    setAuthEventHandlers({ onAuthFailure: failureSpy });

    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/auth/refresh')) {
        return jsonRes(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Revoked' } });
      }
      return jsonRes(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.post('/auth/refresh')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockClear();
    await expect(api.get('/dashboard')).rejects.toMatchObject({ status: 401 });
    // 1 original call + 1 refresh attempt (NO second retry after failed refresh)
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getStoredToken()).toBeNull();
    expect(failureSpy).toHaveBeenCalledTimes(1);
  });

  it('stops retrying after a single retry even if retry still returns 401', async () => {
    setStoredToken('old-token');
    let dashboardCalls = 0;
    let refreshCalls = 0;

    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return jsonRes(200, { success: true, data: { token: 'still-bad-token' } });
      }
      dashboardCalls += 1;
      return jsonRes(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Still rejected' } });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.get('/dashboard')).rejects.toMatchObject({ status: 401 });
    expect(refreshCalls).toBe(1);
    expect(dashboardCalls).toBe(2);
  });

  it('clears AuthContext and redirects to /login when refresh fails on expired session', async () => {
    setStoredToken('expired-token');
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/auth/refresh')) {
        return jsonRes(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Expired session' } });
      }
      return jsonRes(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Expired token' } });
    });
    vi.stubGlobal('fetch', fetchMock);

    const Probe = () => {
      const { user, loading } = useAuth();
      if (loading) return <div>Loading...</div>;
      if (!user) return <div>Redirected to Login</div>;
      return <div>Authenticated: {user.fullName}</div>;
    };

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/app']}>
          <Routes>
            <Route path="/app" element={<Probe />} />
            <Route path="/login" element={<div>Login Screen</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Redirected to Login')).toBeInTheDocument();
    });
    expect(getStoredToken()).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});
