import { useEffect, useMemo, useState } from 'react';

function parseHash() {
  const raw = window.location.hash.replace(/^#/, '');
  const value = raw || '/dashboard';
  const [pathPart, queryPart] = value.split('?');
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  return { path: path.replace(/\/+$/, '') || '/dashboard', query: new URLSearchParams(queryPart || '') };
}

export function navigate(path, { replace = false } = {}) {
  const target = `#${path.startsWith('/') ? path : `/${path}`}`;
  if (replace) {
    window.history.replaceState(null, '', target);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
}

export function useHashRoute() {
  const [route, setRoute] = useState(parseHash);

  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}

export function useQueryState(key, fallback = '') {
  const { query } = useHashRoute();
  return query.get(key) ?? fallback;
}

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) return;
    search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

export function useLocationMeta() {
  const route = useHashRoute();
  return useMemo(() => route, [route.path, route.query.toString()]);
}
