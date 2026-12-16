import React, { useEffect, useState } from 'react';
import useSecureImageUrl from '../hooks/useSecureImageUrl';
import Icon from './Icon';
import { Skeleton } from './Spinner';

export default function SecureImage({ src, alt = 'Attachment', className = '', onClick, style }) {
  const { url, loading, failed } = useSecureImageUrl(src);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  const unavailable = failed || broken;

  if (!src || unavailable) {
    return (
      <span className={`secure-image secure-image--empty ${className}`.trim()} style={style}>
        <Icon name={unavailable ? 'alert-circle' : 'image'} size={22} />
        <span>{unavailable ? 'Unavailable' : 'No image'}</span>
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
      onError={() => setBroken(true)}
    />
  );

  if (!onClick) return image;

  return (
    <button type="button" className="secure-image-button" onClick={onClick} aria-label={`View ${alt}`}>
      {image}
    </button>
  );
}
