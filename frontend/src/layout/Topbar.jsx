import React, { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { ROUTE_TITLES } from '../utils/permissions';
import { formatDateLong } from '../utils/format';
import { navigate } from '../hooks/useHashRoute';

export default function Topbar({ path, onMenu }) {
  const { user, logout } = useAuth();
  const { reference, unreadCount } = useAppData();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );
  const menuRef = useRef(null);
  const routeMeta = ROUTE_TITLES[path];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('attendance_theme', theme);
    } catch {
      // Storage may be unavailable in private mode; the theme still applies for this session.
    }
  }, [theme]);

  useEffect(() => {
    setMenuOpen(false);
  }, [path]);

  useEffect(() => {
    const handleClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button type="button" className="topbar__menu" onClick={onMenu} aria-label="Open navigation">
          <Icon name="menu" size={21} />
        </button>
        <div className="topbar__context">
          <span className="topbar__crumb">AttendanceHub</span>
          <span className="topbar__crumb-separator">/</span>
          <span className="topbar__page">{routeMeta?.title || 'Workspace'}</span>
        </div>
      </div>

      <div className="topbar__right">
        <span className="topbar__date">
          <Icon name="calendar" size={15} />
          {formatDateLong(new Date())}
        </span>
        <span
          className={`network-pill ${reference.ip_authorized ? 'is-authorized' : 'is-restricted'}`.trim()}
          title={reference.ip_rule ? `Matched rule: ${reference.ip_rule}` : 'Your current IP has no matching company rule'}
        >
          <span className="network-pill__dot" />
          {reference.ip_authorized ? 'Office network' : 'Unverified network'}
        </span>

        <button
          type="button"
          className="icon-button topbar__bell"
          onClick={() => navigate('/notifications')}
          aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`}
        >
          <Icon name="bell" size={19} />
          {unreadCount > 0 && <span className="topbar__badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
        </button>

        <button
          type="button"
          className="icon-button topbar__theme"
          onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>

        <div className="account-menu" ref={menuRef}>
          <button
            type="button"
            className={`account-chip ${menuOpen ? 'is-open' : ''}`.trim()}
            onClick={() => setMenuOpen((current) => !current)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <Avatar name={user?.name} src={user?.avatar_url} size="sm" />
            <span className="account-chip__copy">
              <strong>{user?.name}</strong>
              <small>{user?.job_title || user?.roles?.[0]?.name || 'Member'}</small>
            </span>
            <Icon name="chevron-down" size={15} />
          </button>

          {menuOpen && (
            <div className="account-menu__panel" role="menu">
              <div className="account-menu__header">
                <Avatar name={user?.name} src={user?.avatar_url} size="md" />
                <div>
                  <strong>{user?.name}</strong>
                  <span>{user?.email}</span>
                </div>
              </div>
              <button type="button" role="menuitem" onClick={() => navigate('/profile')}>
                <Icon name="user" size={16} />
                My profile
              </button>
              <button type="button" role="menuitem" onClick={() => navigate('/notifications')}>
                <Icon name="bell" size={16} />
                Notifications
                {unreadCount > 0 && <span className="account-menu__count">{unreadCount}</span>}
              </button>
              {reference.ip_authorized !== undefined && (
                <div className="account-menu__info">
                  <Icon name="wifi" size={14} />
                  <span>
                    Your IP: <strong>{reference.client_ip || '—'}</strong>
                  </span>
                </div>
              )}
              <div className="account-menu__divider" />
              <button type="button" role="menuitem" className="is-danger" onClick={logout}>
                <Icon name="logout" size={16} />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
