import React from 'react';
import Icon from './Icon';
import { PageLoader, TableSkeleton } from './Spinner';
import EmptyState from './EmptyState';

export function ErrorBlock({ message, onRetry, compact = false }) {
  return (
    <div className={`error-block ${compact ? 'error-block--compact' : ''}`.trim()}>
      <span className="error-block__icon">
        <Icon name="alert-triangle" size={22} />
      </span>
      <div>
        <strong>Something went wrong</strong>
        <p>{message || 'The requested data could not be loaded.'}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn btn--outline btn--sm" onClick={() => onRetry()}>
          <Icon name="refresh" size={15} />
          Retry
        </button>
      )}
    </div>
  );
}

export function DataState({ loading, error, onRetry, children, skeleton = 'table', rows = 6, columns = 5, empty, isEmpty = false, emptyProps }) {
  if (loading) {
    return skeleton === 'page' ? <PageLoader /> : <TableSkeleton rows={rows} columns={columns} />;
  }

  if (error) return <ErrorBlock message={error} onRetry={onRetry} />;
  if (isEmpty) return <EmptyState {...emptyProps} />;

  return children;
}

export default DataState;
