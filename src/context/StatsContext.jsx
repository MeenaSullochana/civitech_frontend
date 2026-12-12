import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api';

const StatsContext = createContext(null);
export const useStats = () => useContext(StatsContext);

export function StatsProvider({ children }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/dashboard/stats');
      setStats(data);
      setError('');
      return data;
    } catch (e) {
      setError(e?.response?.data?.message || 'Failed to load stats');
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 60_000);
    return () => clearInterval(t);
  }, [refresh]);

  const value = useMemo(() => ({ stats, error, refresh }), [stats, error, refresh]);
  return <StatsContext.Provider value={value}>{children}</StatsContext.Provider>;
}
