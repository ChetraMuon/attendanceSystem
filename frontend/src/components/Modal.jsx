import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  eyebrow,
  icon,
  children,
  footer,
  size = 'md',
  dismissible = true,
  className = '',
}) {
  useEffect(() => {
    if (!open) return undefined;

    const handleKey = (event) => {
      if (event.key === 'Escape' && dismissible) onClose?.();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`modal-panel modal-panel--${size} ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Dialog'}
      >
        <header className="modal-panel__header">
          <div className="modal-panel__heading">
            {icon && (
              <span className="modal-panel__icon">
                <Icon name={icon} size={20} />
              </span>
            )}
            <div>
              {eyebrow && <span className="modal-panel__eyebrow">{eyebrow}</span>}
              {title && <h2>{title}</h2>}
              {subtitle && <p>{subtitle}</p>}
            </div>
          </div>
          {dismissible && (
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog">
              <Icon name="x" size={18} />
            </button>
          )}
        </header>
        <div className="modal-panel__body">{children}</div>
        {footer && <footer className="modal-panel__footer">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}
