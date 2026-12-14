import React from 'react';
import Icon from './Icon';

export function Field({ label, htmlFor, required = false, error, hint, children, className = '', span = false }) {
  return (
    <div className={`field ${span ? 'field--span' : ''} ${error ? 'field--error' : ''} ${className}`.trim()}>
      {label && (
        <label className="field__label" htmlFor={htmlFor}>
          {label}
          {required && <span className="field__required">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="field__error">
          <Icon name="alert-circle" size={13} />
          {error}
        </p>
      ) : (
        hint && <p className="field__hint">{hint}</p>
      )}
    </div>
  );
}

export function TextInput({ error, icon, className = '', ...props }) {
  return (
    <div className={`input-wrap ${icon ? 'input-wrap--icon' : ''} ${error ? 'input-wrap--error' : ''} ${className}`.trim()}>
      {icon && (
        <span className="input-wrap__icon">
          <Icon name={icon} size={17} />
        </span>
      )}
      <input className="input" {...props} />
    </div>
  );
}

export function SelectInput({ error, children, options, placeholder, className = '', ...props }) {
  return (
    <div className={`select-wrap ${error ? 'select-wrap--error' : ''} ${className}`.trim()}>
      <select className="input select" {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {options
          ? options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))
          : children}
      </select>
      <span className="select-wrap__chevron">
        <Icon name="chevron-down" size={16} />
      </span>
    </div>
  );
}

export function TextArea({ error, className = '', rows = 4, ...props }) {
  return (
    <textarea
      rows={rows}
      className={`input textarea ${error ? 'input--error' : ''} ${className}`.trim()}
      {...props}
    />
  );
}

export function Toggle({ checked, onChange, label, description, disabled = false, name }) {
  return (
    <label className={`toggle-field ${disabled ? 'is-disabled' : ''}`.trim()}>
      <span className="toggle-field__copy">
        {label && <span className="toggle-field__label">{label}</span>}
        {description && <span className="toggle-field__description">{description}</span>}
      </span>
      <span className={`toggle ${checked ? 'is-on' : ''}`.trim()}>
        <input
          type="checkbox"
          name={name}
          checked={Boolean(checked)}
          onChange={(event) => onChange?.(event.target.checked, event)}
          disabled={disabled}
        />
        <span className="toggle__track">
          <span className="toggle__thumb" />
        </span>
      </span>
    </label>
  );
}

export function FormActions({ children, className = '' }) {
  return <div className={`form-actions ${className}`.trim()}>{children}</div>;
}

export default Field;
