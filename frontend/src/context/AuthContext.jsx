import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import Spinner from '../components/Spinner';
import { clearSecureImageCache } from '../hooks/useSecureImageUrl';

const AuthContext = createContext(null);

const TOKEN_KEY = 'attendance_token';
const USER_KEY = 'attendance_user';

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => readStoredUser());
  const [bootstrapping, setBootstrapping] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    clearSecureImageCache();
    setToken(null);
    setUser(null);
  }, []);

  const persistUser = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    }
  }, []);

  useEffect(() => {
    let active = true;

    if (!localStorage.getItem(TOKEN_KEY)) {
      setBootstrapping(false);
      return () => {
        active = false;
      };
    }

    api
      .get('/me')
      .then((response) => {
        if (!active) return;
        persistUser(response.data.user);
        setToken(localStorage.getItem(TOKEN_KEY));
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setBootstrapping(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession, persistUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
      window.location.hash = '#/login';
    };
    window.addEventListener('attendance:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('attendance:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const response = await api.post('/login', {
        ...credentials,
        device_name: `web-${navigator.platform || 'browser'}`.slice(0, 100),
      });

      localStorage.setItem(TOKEN_KEY, response.data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(response.data.user));
      setToken(response.data.token);
      setUser(response.data.user);
      window.location.hash = '#/dashboard';

      return response;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/logout');
    } catch {
      // The local session must be cleared even if the token already expired.
    } finally {
      clearSession();
      window.location.hash = '#/login';
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const response = await api.get('/me');
    persistUser(response.data.user);
    return response.data.user;
  }, [persistUser]);

  const value = useMemo(
    () => ({
      token,
      user,
      bootstrapping,
      isAuthenticated: Boolean(user && token),
      login,
      logout,
      refreshUser,
      setUser: persistUser,
      hasPermission: (permission) =>
        Boolean(user) && (user.level === 'admin' || user.permissions?.includes(permission)),
    }),
    [token, user, bootstrapping, login, logout, refreshUser, persistUser]
  );

  if (bootstrapping) {
    return (
      <div className="boot-screen">
        <div className="boot-logo">
          <span className="brand-mark">✓</span>
        </div>
        <div className="boot-title">AttendanceHub</div>
        <Spinner />
        <p className="boot-caption">Securing your workspace…</p>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
