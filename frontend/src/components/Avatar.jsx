import React, { useEffect, useState } from 'react';
import useSecureImageUrl from '../hooks/useSecureImageUrl';
import { initials } from '../utils/format';

const PALETTE = [
  ['#dff4e8', '#0c8442'],
  ['#dcfce7', '#15803d'],
  ['#fef3c7', '#b45309'],
  ['#fce7f3', '#be185d'],
  ['#ede9fe', '#6d28d9'],
  ['#cffafe', '#01a4df'],
  ['#fee2e2', '#b91c1c'],
  ['#e0e7ff', '#4338ca'],
];

function hash(value = '') {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

export default function Avatar({ name = '', src, size = 'md', className = '' }) {
  const [background, color] = PALETTE[hash(name) % PALETTE.length];
  const { url, failed } = useSecureImageUrl(src);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  const showImage = Boolean(src && url && !failed && !broken);

  return (
    <span
      className={`avatar avatar--${size} ${showImage ? 'avatar--photo' : ''} ${className}`.trim()}
      style={{ background, color }}
      title={name}
      aria-label={name}
    >
      {showImage ? <img src={url} alt={name} onError={() => setBroken(true)} /> : <span>{initials(name) || '?'}</span>}
    </span>
  );
}
