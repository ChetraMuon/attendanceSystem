import React from 'react';
import Icon from './Icon';

export default function SectionCard({
  title,
  subtitle,
  action,
  icon,
  children,
  className = '',
  bodyClassName = '',
  flush = false,
}) {
  return (
    <section className={`section-card ${className}`.trim()}>
      {(title || action) && (
        <header className="section-card__header">
          <div className="section-card__heading">
            {icon && (
              <span className="section-card__icon">
                <Icon name={icon} size={18} />
              </span>
            )}
            <div>
              {title && <h2 className="section-card__title">{title}</h2>}
              {subtitle && <p className="section-card__subtitle">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="section-card__action">{action}</div>}
        </header>
      )}
      <div className={`section-card__body ${flush ? 'section-card__body--flush' : ''} ${bodyClassName}`.trim()}>
        {children}
      </div>
    </section>
  );
}
