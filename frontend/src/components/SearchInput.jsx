import React from 'react';
import Icon from './Icon';
import { TextInput } from './FormField';

export default function SearchInput({ value, onChange, placeholder = 'Search…', className = '', ...props }) {
  return (
    <div className={`search-input ${className}`.trim()}>
      <TextInput
        type="search"
        icon="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange?.(event.target.value)}
        aria-label={placeholder}
        {...props}
      />
      {value && (
        <button type="button" className="search-input__clear" onClick={() => onChange?.('')} aria-label="Clear search">
          <Icon name="x" size={14} />
        </button>
      )}
    </div>
  );
}
