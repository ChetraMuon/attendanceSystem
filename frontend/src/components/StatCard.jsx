import React from 'react';
import Icon from './Icon';

export default function StatCard({ icon = 'activity', tone = 'blue', label, value, hint, onClick, className = '' }) {
  const Element = onClick ? 'button' : 'div';

  return (
    <Element
      type={onClick ? 'button' : undefined}
      className={`stat-card stat-card--${tone} ${onClick ? 'stat-card--clickable' : ''} ${className}`.trim()}
      onClick={onClick}
    >
      <span className="stat-card__icon">
        <Icon name={icon} size={20} />
      </span>
      <div className="stat-card__content">
        <span className="stat-card__label">{label}</span>
        <strong className="stat-card__value">{value ?? '—'}</strong>
        {hint && <span className="stat-card__hint">{hint}</span>}
      </div>
    </Element>
  );
}
