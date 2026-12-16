import React from 'react';
import Icon from '../components/Icon';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { NAV_SECTIONS, ROUTE_ACCESS } from '../utils/permissions';
import { LEVEL_LABELS } from '../utils/format';
import { navigate } from '../hooks/useHashRoute';

function ScopeSummary({ user }) {
  if (user?.level === 'admin') {
    return <span>All departments · Global scope</span>;
  }
  if (user?.level === 'department') {
    return <span>{user.department?.name || 'Department'} · Department scope</span>;
  }
  if (user?.level === 'office') {
    return (
      <span>
        {user.office?.name || 'Office'}
        {user.department?.name ? ` · ${user.department.name}` : ''}
      </span>
    );
  }
  return (
    <span>
      {user.office?.name || 'Office'}
      {user.department?.name ? ` · ${user.department.name}` : ''}
    </span>
  );
}

export default function Sidebar({ path, open, onClose }) {
  const { user, logout, hasPermission } = useAuth();
  const { reference, unreadCount } = useAppData();

  const sections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.permission || hasPermission(item.permission)),
  })).filter((section) => section.items.length);

  return (
    <>
      <div className={`sidebar-backdrop ${open ? 'is-visible' : ''}`.trim()} onClick={onClose} aria-hidden="true" />
      <aside className={`sidebar ${open ? 'is-open' : ''}`.trim()} aria-label="Main navigation">
        <div className="sidebar__brand">
          <a className="brand" href="#/dashboard" onClick={onClose}>
            <span className="brand__mark">
              <Icon name="check" size={19} strokeWidth={2.6} />
            </span>
            <span className="brand__copy">
              <strong>AttendanceHub</strong>
              <small>Workforce control center</small>
            </span>
          </a>
          <button type="button" className="sidebar__close" onClick={onClose} aria-label="Close navigation">
            <Icon name="x" size={19} />
          </button>
        </div>

        <div className="sidebar__scope">
          <div className="sidebar__scope-top">
            <span className="sidebar__scope-label">Current scope</span>
            <Badge status={user?.level} />
          </div>
          <p className="sidebar__scope-name">
            <ScopeSummary user={user} />
          </p>
          <button
            type="button"
            className={`network-state ${reference.ip_authorized ? 'is-authorized' : 'is-restricted'}`.trim()}
            onClick={() => navigate('/company-ips')}
            title={reference.ip_rule ? `Matched rule: ${reference.ip_rule}` : 'No matching company IP rule'}
          >
            <Icon name={reference.ip_authorized ? 'wifi' : 'shield'} size={14} />
            <span>{reference.ip_authorized ? 'Company network verified' : 'Network not authorized'}</span>
            <Icon name="chevron-right" size={13} />
          </button>
        </div>

        <nav className="sidebar__nav">
          {sections.map((section) => (
            <div className="nav-section" key={section.label}>
              <p className="nav-section__label">{section.label}</p>
              {section.items.map((item) => {
                const isActive = path === item.path;
                return (
                  <a
                    key={item.path}
                    href={`#${item.path}`}
                    className={`nav-item ${isActive ? 'is-active' : ''}`.trim()}
                    onClick={onClose}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="nav-item__icon">
                      <Icon name={item.icon} size={19} />
                    </span>
                    <span className="nav-item__label">{item.label}</span>
                    {item.path === '/notifications' && unreadCount > 0 && (
                      <span className="nav-item__count">{unreadCount > 9 ? '9+' : unreadCount}</span>
                    )}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__user">
            <Avatar name={user?.name} src={user?.avatar_url} size="md" />
            <div className="sidebar__user-copy">
              <strong>{user?.name}</strong>
              <span>{user?.roles?.[0]?.name || LEVEL_LABELS[user?.level] || 'Member'}</span>
            </div>
            <button
              type="button"
              className="sidebar__logout"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
            >
              <Icon name="logout" size={17} />
            </button>
          </div>
          <p className="sidebar__version">
            <Icon name="shield" size={12} />
            Secure session · {reference.timezone || 'Asia/Manila'}
          </p>
        </div>
      </aside>
    </>
  );
}
