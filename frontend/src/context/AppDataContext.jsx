import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/client';
import { useAuth } from './AuthContext';

const AppDataContext = createContext(null);

const EMPTY_REFERENCE = {
  departments: [],
  offices: [],
  staff: [],
  assignment_titles: [],
  staff_positions: [],
  roles: [],
  permissions: [],
  request_types: [],
  statuses: [],
  client_ip: '',
  ip_authorized: false,
  ip_rule: null,
  attendance_allowed: false,
  field_work_ip_exemption: false,
  today: '',
  timezone: 'UTC',
};

export function AppDataProvider({ children }) {
  const { user } = useAuth();
  const [reference, setReference] = useState(EMPTY_REFERENCE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refreshReference = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await api.get('/reference-data');
      if (mounted.current) {
        setReference({ ...EMPTY_REFERENCE, ...response.data });
        setError(null);
      }
    } catch (requestError) {
      if (mounted.current) {
        setError(requestError.response?.data?.message || 'Unable to load reference data.');
      }
    } finally {
      if (mounted.current && !silent) setLoading(false);
    }
  }, []);

  const refreshUnread = useCallback(async () => {
    try {
      const response = await api.get('/notifications/unread-count');
      if (mounted.current) setUnreadCount(response.data.count || 0);
    } catch {
      // Notifications are non-critical; keep the current count.
    }
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    refreshReference();
    refreshUnread();
    const interval = setInterval(refreshUnread, 60000);
    return () => clearInterval(interval);
  }, [user?.id, refreshReference, refreshUnread]);

  const value = useMemo(
    () => ({
      reference,
      loading,
      error,
      refreshReference,
      unreadCount,
      setUnreadCount,
      refreshUnread,
    }),
    [reference, loading, error, refreshReference, unreadCount, refreshUnread]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) throw new Error('useAppData must be used inside AppDataProvider');
  return context;
}
