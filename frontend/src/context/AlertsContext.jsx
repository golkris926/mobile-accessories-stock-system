import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const AlertsContext = createContext({ unread: 0, lowStock: 0, outOfStock: 0, refresh: () => {} });

// Badge numbers for the bell, sidebar and dashboard. Refreshes every minute and on every page change.
export function AlertsProvider({ children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [counts, setCounts] = useState({ unread: 0, lowStock: 0, outOfStock: 0 });

  const refresh = useCallback(() => {
    api.get('/notifications/summary').then((r) => setCounts(r.data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    const t = setInterval(refresh, 60000);
    return () => clearInterval(t);
  }, [user, refresh]);

  useEffect(() => { if (user) refresh(); }, [user, pathname, refresh]);

  return <AlertsContext.Provider value={{ ...counts, refresh }}>{children}</AlertsContext.Provider>;
}

export const useAlerts = () => useContext(AlertsContext);
