import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/client';

/**
 * Small data-fetching hook. The URL is the single source of truth; callers
 * build query strings with buildQuery so pagination and filters stay in sync.
 */
export default function useApi(url, { immediate = true } = {}) {
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(Boolean(url && immediate));
  const [error, setError] = useState(null);
  const requestId = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(
    async ({ silent = false, nextUrl } = {}) => {
      const target = nextUrl ?? url;
      if (!target) {
        setLoading(false);
        return null;
      }

      const id = ++requestId.current;
      if (!silent) setLoading(true);
      setError(null);

      try {
        const response = await api.get(target);
        if (!mounted.current || id !== requestId.current) return null;
        setData(response.data);
        setMeta(response.meta ?? null);
        return response;
      } catch (requestError) {
        if (!mounted.current || id !== requestId.current) return null;
        setError(getErrorMessage(requestError));
        return null;
      } finally {
        if (mounted.current && id === requestId.current) setLoading(false);
      }
    },
    [url]
  );

  useEffect(() => {
    if (immediate && url) load();
    if (!url) {
      setLoading(false);
      setData(null);
      setMeta(null);
    }
  }, [url, immediate, load]);

  return { data, meta, loading, error, refresh: load, setData, setMeta };
}
