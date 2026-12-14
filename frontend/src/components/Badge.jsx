import React from 'react';
import { STATUS_LABELS, LEVEL_LABELS } from '../utils/format';

const TONE_BY_STATUS = {
  present: 'success',
  active: 'success',
  approved: 'success',
  completed: 'success',
  late: 'warning',
  pending: 'warning',
  on_leave: 'violet',
  half_day: 'violet',
  field_work: 'cyan',
  absent: 'danger',
  rejected: 'danger',
  inactive: 'muted',
  admin: 'violet',
  department: 'blue',
  office: 'cyan',
  staff: 'slate',
};

export default function Badge({ tone, status, children, dot = false, className = '', icon }) {
  const key = tone || status;
  const label = children || STATUS_LABELS[status] || LEVEL_LABELS[status] || status || '';
  const resolvedTone = TONE_BY_STATUS[key] || key || 'slate';

  return (
    <span className={`badge badge--${resolvedTone} ${dot ? 'badge--dot' : ''} ${className}`.trim()}>
      {dot && <span className="badge__dot" aria-hidden="true" />}
      {label}
    </span>
  );
}
