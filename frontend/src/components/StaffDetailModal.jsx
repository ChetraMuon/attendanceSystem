import React from 'react';
import useApi from '../hooks/useApi';
import Modal from './Modal';
import Avatar from './Avatar';
import Badge from './Badge';
import Icon from './Icon';
import { ErrorBlock } from './DataState';
import { PageLoader } from './Spinner';
import { formatDate, formatDateTime, formatTime, minutesToHours, LEVEL_LABELS } from '../utils/format';

export default function StaffDetailModal({ staffId, open, onClose, onEdit }) {
  const { data, loading, error, refresh } = useApi(open && staffId ? `/staff/${staffId}` : null);

  const user = data?.user;
  const profile = user?.staff_profile || {};
  const summary = data?.summary || {};

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Staff profile"
      title={user?.name || 'Loading staff member…'}
      subtitle={user?.employee_code ? `Employee ${user.employee_code}` : user?.email}
      icon="id-card"
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
          {onEdit && user && (
            <button type="button" className="btn btn--primary" onClick={() => onEdit(user)}>
              <Icon name="edit" size={16} />
              Edit account
            </button>
          )}
        </>
      }
    >
      {loading && <PageLoader label="Loading staff profile…" />}
      {error && <ErrorBlock message={error} onRetry={refresh} />}

      {user && (
        <>
          <div className="profile-hero">
            <Avatar name={user.name} src={user.avatar_url} size="xl" />
            <div className="profile-hero__copy">
              <h3>{user.name}</h3>
              <p>
                {user.staff_position?.title || user.job_title || profile.designation || LEVEL_LABELS[user.level]}
                {user.office?.name ? ` · ${user.office.name}` : ''}
              </p>
              <div className="profile-hero__badges">
                <Badge status={user.is_active ? 'active' : 'inactive'} dot />
                {user.roles?.map((role) => (
                  <Badge key={role.id} tone="blue">
                    {role.name}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="detail-grid detail-grid--stats">
            <div className="detail-stat">
              <span>Present this month</span>
              <strong>{summary.present_this_month ?? 0}</strong>
              <small>{summary.late_this_month ?? 0} late arrivals</small>
            </div>
            <div className="detail-stat">
              <span>Hours this month</span>
              <strong>{summary.hours_this_month ?? 0}h</strong>
              <small>{user.attendance_count ?? 0} total records</small>
            </div>
            <div className="detail-stat">
              <span>Department</span>
              <strong>{user.department?.name || '—'}</strong>
              <small>{user.office?.name || 'No office'}</small>
            </div>
            <div className="detail-stat">
              <span>Last login</span>
              <strong className="detail-stat__small">{user.last_login_at ? formatDateTime(user.last_login_at) : 'Never'}</strong>
              <small>Account created {formatDate(user.created_at)}</small>
            </div>
          </div>

          <div className="detail-grid">
            <div className="detail-block">
              <h4>Contact information</h4>
              <ul className="detail-list">
                <li>
                  <Icon name="mail" size={15} />
                  <span>{user.email}</span>
                </li>
                <li>
                  <Icon name="phone" size={15} />
                  <span>{user.phone || 'No phone on file'}</span>
                </li>
                <li>
                  <Icon name="user" size={15} />
                  <span>@{user.username || 'no-username'}</span>
                </li>
                <li>
                  <Icon name="map-pin" size={15} />
                  <span>{[profile.address, profile.city].filter(Boolean).join(', ') || 'No address on file'}</span>
                </li>
              </ul>
            </div>

            <div className="detail-block">
              <h4>Employment details</h4>
              <ul className="detail-list">
                <li>
                  <Icon name="briefcase" size={15} />
                  <span>{user.staff_position?.title || profile.designation || user.job_title || 'No designation'}</span>
                </li>
                <li>
                  <Icon name="calendar" size={15} />
                  <span>Joined {profile.join_date ? formatDate(profile.join_date) : '—'}</span>
                </li>
                <li>
                  <Icon name="user-check" size={15} />
                  <span>
                    {profile.emergency_contact_name || 'No emergency contact'}
                    {profile.emergency_contact_phone ? ` · ${profile.emergency_contact_phone}` : ''}
                  </span>
                </li>
                <li>
                  <Icon name="shield" size={15} />
                  <span>{user.permissions?.length || 0} effective permissions</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="detail-section-title">
            <h4>Recent attendance</h4>
            <span>{data.recent_attendance?.length || 0} record(s)</span>
          </div>

          {data.recent_attendance?.length ? (
            <div className="table-wrap table-wrap--flush">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Check in</th>
                    <th>Check out</th>
                    <th>Hours</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_attendance.map((record) => (
                    <tr key={record.id}>
                      <td>{formatDate(record.attendance_date)}</td>
                      <td>{formatTime(record.check_in_at)}</td>
                      <td>{formatTime(record.check_out_at)}</td>
                      <td>{minutesToHours(record.worked_minutes)}</td>
                      <td>
                        <Badge status={record.status} dot />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="cell-muted">No attendance records have been recorded yet.</p>
          )}
        </>
      )}
    </Modal>
  );
}
