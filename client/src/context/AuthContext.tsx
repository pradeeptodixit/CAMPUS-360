import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  api,
  getStoredToken,
  resetApiAuthState,
  setAuthEventHandlers,
  setStoredToken,
} from '../services/api';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: Record<string, unknown>) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [loading, setLoading] = useState(true);

  const clearAuthState = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setAuthEventHandlers({
      onTokenRefreshed: (nextToken) => {
        setToken(nextToken);
      },
      onAuthFailure: () => {
        clearAuthState();
      },
    });
    return () => {
      setAuthEventHandlers({});
    };
  }, [clearAuthState]);

  const refreshUser = useCallback(async () => {
    const currentToken = getStoredToken();
    const onProtectedRoute =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/app');

    // Avoid needless 401 refresh attempts for anonymous visitors on public pages
    if (!currentToken && !onProtectedRoute) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get<UserProfile>('/auth/me');
      setUser(res.data);
      // Read freshly stored token in case api.ts transparently rotated it on 401
      setToken(getStoredToken());
    } catch {
      clearAuthState();
    } finally {
      setLoading(false);
    }
  }, [clearAuthState]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    resetApiAuthState();
    const res = await api.post<{ token: string; user: UserProfile }>('/auth/login', {
      email,
      password,
    });
    setStoredToken(res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload: Record<string, unknown>) => {
    resetApiAuthState();
    const res = await api.post<{ token: string; user: UserProfile }>('/auth/register', payload);
    setStoredToken(res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout', undefined, { skipAuthRefresh: true });
    } catch {
      // clear local state regardless
    }
    resetApiAuthState();
    clearAuthState();
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
