import React, { useEffect, useState } from 'react';
import api, { stripApiPrefix } from '../api/client';
import Icon from './Icon';
import { Skeleton } from './Spinner';

const cache = new Map();

function loadImage(src) {
  const key = stripApiPrefix(src);
  if (!cache.has(key)) {
    const promise = api
      .get(key, { responseType: 'blob' })
      .then((blob) => {
        if (blob instanceof Blob && blob.type && !blob.type.startsWith('image/')) {
          throw new Error('The server returned an invalid image response.');
        }
        const url = URL.createObjectURL(blob);
        cache.set(key, { promise: Promise.resolve(url), url, failed: false });
        return url;
      })
      .catch((error) => {
        cache.set(key, { promise: Promise.reject(error), failed: true });
        throw error;
      });
    cache.set(key, { promise, failed: false });
  }

  return cache.get(key).promise;
}

export default function SecureImage({ src, alt = 'Attachment', className = '', onClick, style }) {
  const [url, setUrl] = useState(() => {
    if (!src) return null;
    if (/^(blob:|data:)/.test(src)) return src;
    return cache.get(stripApiPrefix(src))?.url || null;
  });
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(Boolean(src && !url));

  useEffect(() => {
    if (!src) return undefined;
    if (/^(blob:|data:)/.test(src)) {
      setUrl(src);
      setLoading(false);
      setFailed(false);
      return undefined;
    }

    let active = true;
    const cached = cache.get(stripApiPrefix(src));
    if (cached?.url) {
      setUrl(cached.url);
      setLoading(false);
      setFailed(false);
      return undefined;
    }

    setLoading(true);
    setFailed(false);

    loadImage(src)
      .then((objectUrl) => {
        if (!active) return;
        setUrl(objectUrl);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [src]);

  if (!src || failed) {
    return (
      <span className={`secure-image secure-image--empty ${className}`.trim()} style={style}>
        <Icon name={failed ? 'alert-circle' : 'image'} size={22} />
        <span>{failed ? 'Unavailable' : 'No image'}</span>
      </span>
    );
  }

  if (loading) {
    return <Skeleton className={`secure-image secure-image--loading ${className}`.trim()} style={style} />;
  }

  const image = (
    <img
      src={url}
      alt={alt}
      className={`secure-image ${className}`.trim()}
      style={style}
      loading="lazy"
      onError={() => {
        setFailed(true);
        setLoading(false);
      }}
    />
  );

  if (!onClick) return image;

  return (
    <button type="button" className="secure-image-button" onClick={onClick} aria-label={`View ${alt}`}>
      {image}
    </button>
  );
}
