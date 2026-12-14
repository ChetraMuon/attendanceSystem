import React from 'react';

export default function Spinner({ size = 'md', label = 'Loading', className = '' }) {
  return (
    <span className={`spinner spinner--${size} ${className}`.trim()} role="status" aria-label={label}>
      <span className="spinner__ring" />
    </span>
  );
}

export function PageLoader({ label = 'Loading workspace…' }) {
  return (
    <div className="page-loader">
      <Spinner size="lg" />
      <p>{label}</p>
    </div>
  );
}

export function Skeleton({ className = '', style }) {
  return <span className={`skeleton ${className}`.trim()} style={style} aria-hidden="true" />;
}

export function TableSkeleton({ rows = 6, columns = 5 }) {
  return (
    <div className="table-skeleton" aria-hidden="true">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div className="table-skeleton__row" key={rowIndex}>
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <Skeleton
              key={columnIndex}
              className="table-skeleton__cell"
              style={{ width: columnIndex === 0 ? '28%' : `${Math.max(8, 60 / columns)}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
