import { useEffect, useState } from 'react';
import api, { stripApiPrefix } from '../api/client';

const cache = new Map();

function isInlineSource(src = '') {
  return /^(blob:|data:)/.test(src);
}

function loadImage(src) {
  const key = stripApiPrefix(src);
  const cached = cache.get(key);

  if (cached?.url) {
    return Promise.resolve(cached.url);
  }

  if (cached?.promise) {
    return cached.promise;
  }

  if (cached?.failed) {
    return Promise.reject(new Error('Image unavailable.'));
  }

  const promise = api
    .get(key, { responseType: 'blob' })
    .then((blob) => {
      if (blob instanceof Blob && blob.type && !blob.type.startsWith('image/')) {
        throw new Error('The server returned an invalid image response.');
      }
      const url = URL.createObjectURL(blob);
      cache.set(key, { promise: null, url, failed: false });
      return url;
    })
    .catch((error) => {
      cache.set(key, { promise: null, url: null, failed: true });
      throw error;
    });

  cache.set(key, { promise, url: null, failed: false });

  return promise;
}

function initialState(src) {
  if (!src) return { url: null, loading: false, failed: false };
  if (isInlineSource(src)) return { url: src, loading: false, failed: false };

  const cached = cache.get(stripApiPrefix(src));

  return {
    url: cached?.url || null,
    loading: !cached?.url && !cached?.failed,
    failed: Boolean(cached?.failed),
  };
}

export default function useSecureImageUrl(src) {
  const [state, setState] = useState(() => initialState(src));

  useEffect(() => {
    if (!src) {
      setState({ url: null, loading: false, failed: false });
      return undefined;
    }

    if (isInlineSource(src)) {
      setState({ url: src, loading: false, failed: false });
      return undefined;
    }

    const key = stripApiPrefix(src);
    const cached = cache.get(key);

    if (cached?.url) {
      setState({ url: cached.url, loading: false, failed: false });
      return undefined;
    }

    if (cached?.failed) {
      setState({ url: null, loading: false, failed: true });
      return undefined;
    }

    let active = true;
    setState({ url: null, loading: true, failed: false });

    loadImage(src)
      .then((url) => {
        if (active) setState({ url, loading: false, failed: false });
      })
      .catch(() => {
        if (active) setState({ url: null, loading: false, failed: true });
      });

    return () => {
      active = false;
    };
  }, [src]);

  return state;
}

export function clearSecureImageCache() {
  cache.forEach((entry) => {
    if (entry.url) URL.revokeObjectURL(entry.url);
  });
  cache.clear();
}
