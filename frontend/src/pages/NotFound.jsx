import React from 'react';
import Icon from '../components/Icon';
import { navigate } from '../hooks/useHashRoute';
import { useAuth } from '../context/AuthContext';

export default function NotFound({ path }) {
  return (
    <div className="page">
      <div className="not-found">
        <span className="not-found__code">404</span>
        <span className="not-found__icon">
          <Icon name="map" size={30} />
        </span>
        <h1>This page is off the map</h1>
        <p>
          {path ? (
            <>
              No workspace route matches <code>{path}</code>. It may have been renamed or removed.
            </>
          ) : (
            'The page you are looking for could not be found.'
          )}
        </p>
        <div className="not-found__actions">
          <button type="button" className="btn btn--outline" onClick={() => window.history.back()}>
            <Icon name="arrow-left" size={16} />
            Go back
          </button>
          <button type="button" className="btn btn--primary" onClick={() => navigate('/dashboard')}>
            <Icon name="grid" size={16} />
            Return to dashboard
          </button>
        </div>
      </div>
    </div>
  );
}

export function AccessDenied({ permission }) {
  const { user } = useAuth();

  return (
    <div className="page">
      <div className="not-found not-found--denied">
        <span className="not-found__code">403</span>
        <span className="not-found__icon">
          <Icon name="shield" size={30} />
        </span>
        <h1>Access restricted</h1>
        <p>
          Your account ({user?.name || 'current user'}) does not have the permission required to open this section
          {permission ? (
            <>
              {' '}
              — <code>{permission}</code>.
            </>
          ) : (
            '.'
          )}
        </p>
        <p className="not-found__hint">
          If you believe this is a mistake, ask an administrator to review your role assignments or direct grants.
        </p>
        <div className="not-found__actions">
          <button type="button" className="btn btn--outline" onClick={() => window.history.back()}>
            <Icon name="arrow-left" size={16} />
            Go back
          </button>
          <button type="button" className="btn btn--primary" onClick={() => navigate('/dashboard')}>
            <Icon name="grid" size={16} />
            Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
