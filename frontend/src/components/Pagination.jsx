import React from 'react';
import Icon from './Icon';

function pageList(current, last) {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);

  const pages = new Set([1, last, current, current - 1, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= last).sort((a, b) => a - b);
  const result = [];

  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push(`gap-${page}`);
    result.push(page);
  });

  return result;
}

export default function Pagination({ meta, onPage, className = '' }) {
  if (!meta || !meta.last_page || meta.last_page <= 1) {
    return meta?.total ? (
      <div className={`pagination pagination--simple ${className}`.trim()}>
        <span>{meta.total} record{meta.total === 1 ? '' : 's'}</span>
      </div>
    ) : null;
  }

  const { current_page: current, last_page: last, from, to, total } = meta;

  return (
    <div className={`pagination ${className}`.trim()}>
      <span className="pagination__summary">
        Showing <strong>{from || 0}</strong>–<strong>{to || 0}</strong> of <strong>{total}</strong>
      </span>
      <div className="pagination__controls">
        <button
          type="button"
          className="pagination__button"
          onClick={() => onPage?.(current - 1)}
          disabled={current <= 1}
          aria-label="Previous page"
        >
          <Icon name="chevron-left" size={16} />
        </button>
        {pageList(current, last).map((page) =>
          typeof page === 'string' ? (
            <span key={page} className="pagination__ellipsis">
              …
            </span>
          ) : (
            <button
              type="button"
              key={page}
              className={`pagination__button ${page === current ? 'is-active' : ''}`.trim()}
              onClick={() => onPage?.(page)}
              aria-current={page === current ? 'page' : undefined}
            >
              {page}
            </button>
          )
        )}
        <button
          type="button"
          className="pagination__button"
          onClick={() => onPage?.(current + 1)}
          disabled={current >= last}
          aria-label="Next page"
        >
          <Icon name="chevron-right" size={16} />
        </button>
      </div>
    </div>
  );
}
