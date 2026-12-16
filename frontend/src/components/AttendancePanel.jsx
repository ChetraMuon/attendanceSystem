import React, { useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import Icon from './Icon';
import Badge from './Badge';
import ButtonSpinner from './Spinner';
import Modal from './Modal';
import { TextArea } from './FormField';
import { formatDateLong, formatTime, minutesToHours } from '../utils/format';

function LiveClock({ compact = false }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={`live-clock ${compact ? 'live-clock--compact' : ''}`.trim()}>
      <strong>
        {now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
        <span>{now.toLocaleTimeString(undefined, { second: '2-digit' }).replace(/[^0-9]/g, '').slice(-2)}</span>
      </strong>
      <small>{now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</small>
    </div>
  );
}

export default function AttendancePanel({ compact = false, onChanged }) {
  const { user, refreshUser } = useAuth();
  const { refreshReference } = useAppData();
  const toast = useToast();
  const { data, loading, error, refresh } = useApi('/attendance/status');
  const [submitting, setSubmitting] = useState(null);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [networkAlert, setNetworkAlert] = useState(null);

  const attendance = data?.attendance;
  const ipAuthorized = data?.ip_authorized;
  const attendanceAllowed = data?.attendance_allowed ?? ipAuthorized;
  const fieldWorkIpExemption = data?.field_work_ip_exemption;
  const status = attendance?.status;

  const workedMinutes = useMemo(() => {
    if (!attendance?.check_in_at) return 0;
    if (attendance.worked_minutes) return attendance.worked_minutes;
    const firstSegment = attendance.check_out_at
      ? Math.max(0, Math.round((new Date(attendance.check_out_at).getTime() - new Date(attendance.check_in_at).getTime()) / 60000))
      : Math.max(0, Math.round((Date.now() - new Date(attendance.check_in_at).getTime()) / 60000));
    const secondSegment = attendance.check_in_at_2
      ? attendance.check_out_at_2
        ? Math.max(0, Math.round((new Date(attendance.check_out_at_2).getTime() - new Date(attendance.check_in_at_2).getTime()) / 60000))
        : Math.max(0, Math.round((Date.now() - new Date(attendance.check_in_at_2).getTime()) / 60000))
      : 0;
    return firstSegment + secondSegment;
  }, [attendance]);

  const openNetworkAlert = (kind, payload = null) => {
    const actionLabel = kind === 'out' ? 'Check-out' : 'Check-in';
    setNetworkAlert({
      title: `${actionLabel} blocked by network`,
      message:
        payload?.message ||
        `${actionLabel} is only available from a registered company network. Your current connection does not match any authorized company IP.`,
      ip: payload?.data?.client_ip || data?.client_ip || 'Unknown',
    });
  };

  const recheckNetwork = async () => {
    const response = await refresh({ silent: true });
    await refreshReference(true);
    setNetworkAlert(null);

    if (response?.data?.attendance_allowed ?? response?.data?.ip_authorized) {
      if (response?.data?.field_work_ip_exemption) {
        toast.success('Approved department field work authorizes attendance outside the office network.');
        return;
      }
      toast.success('Network verified. You can check in now.');
    } else {
      toast.warning('Still connected to an unauthorized network. Join your office Wi-Fi and try again.');
    }
  };

  const submit = async (kind) => {
    setSubmitting(kind);
    try {
      const response = await api.post(`/attendance/check-${kind}`, {
        notes: notes || undefined,
      });
      toast.success(response.message || `Checked ${kind === 'in' ? 'in' : 'out'} successfully.`);
      setNotes('');
      setShowNotes(false);
      await refresh({ silent: true });
      await refreshReference(true);
      await refreshUser?.();
      onChanged?.();
    } catch (requestError) {
      const payload = requestError?.response?.data;
      const blockedByNetwork =
        requestError?.response?.status === 403 &&
        (payload?.data?.ip_authorized === false || /authorized company network/i.test(payload?.message || ''));

      if (blockedByNetwork) {
        openNetworkAlert(kind, payload);
        await refresh({ silent: true });
      } else {
        toast.error(getErrorMessage(requestError));
      }
    } finally {
      setSubmitting(null);
    }
  };

  const triggerAction = (kind) => {
    if (!attendanceAllowed) {
      openNetworkAlert(kind);
      return;
    }
    submit(kind);
  };

  if (loading && !data) {
    return (
      <div className={`attendance-panel attendance-panel--loading ${compact ? 'attendance-panel--compact' : ''}`.trim()}>
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--clock" />
        <div className="skeleton skeleton--row" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="attendance-panel attendance-panel--error">
        <Icon name="alert-triangle" size={22} />
        <p>{error}</p>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => refresh()}>
          Retry
        </button>
      </div>
    );
  }

  const hasCheckedIn = Boolean(attendance?.check_in_at);
  const hasCheckedOut = Boolean(attendance?.check_out_at);
  const hasCheckedIn2 = Boolean(attendance?.check_in_at_2);
  const hasCheckedOut2 = Boolean(attendance?.check_out_at_2);
  const canCheckIn = data?.can_check_in;
  const canCheckOut = data?.can_check_out;
  const dayComplete = hasCheckedOut2;

  return (
    <div className={`attendance-panel ${compact ? 'attendance-panel--compact' : ''}`.trim()}>
      <div className="attendance-panel__hero">
        <div className="attendance-panel__intro">
          <span className="attendance-panel__eyebrow">
            <Icon name="calendar-check" size={14} />
            {formatDateLong(data?.date)}
          </span>
          <h2>
            {dayComplete ? 'Day complete' : hasCheckedIn ? 'You are on the clock' : 'Ready to start your day?'}
          </h2>
          <p>
            {user?.office?.name ? `${user.office.name}` : 'Your assigned office'}
            {data?.morning_start_time && data?.morning_end_time && (
              <> · AM {formatTime(data.morning_start_time)} – {formatTime(data.morning_end_time)}</>
            )}
            {data?.afternoon_start_time && data?.afternoon_end_time && (
              <> · PM {formatTime(data.afternoon_start_time)} – {formatTime(data.afternoon_end_time)}</>
            )}
          </p>
        </div>
        <LiveClock compact={compact} />
      </div>

      <div className="attendance-panel__status-row">
        <Badge status={status || 'inactive'} dot>
          {status ? undefined : 'Not checked in'}
        </Badge>
        {attendance?.late_minutes > 0 && (
          <span className="attendance-panel__late">
            <Icon name="clock" size={14} />
            {attendance.late_minutes} min late
          </span>
        )}
        <button
          type="button"
          className={`network-inline ${attendanceAllowed ? 'is-authorized' : 'is-restricted'}`.trim()}
          onClick={() => refresh()}
          title={fieldWorkIpExemption ? 'Approved department field work allows attendance outside the office network' : "Re-check this device's network"}
        >
          <span />
          {ipAuthorized ? 'Network verified' : fieldWorkIpExemption ? 'Field work access' : 'Unauthorized network'}
          <Icon name="refresh" size={12} />
        </button>
      </div>

      {!attendanceAllowed && (
        <div className="inline-alert inline-alert--warning">
          <Icon name="shield" size={17} />
          <span>
            Attendance is restricted to company networks. Connect to an authorized office network to check in or out.
            <small>Detected IP: {data?.client_ip || 'unknown'}</small>
          </span>
        </div>
      )}

      {fieldWorkIpExemption && (
        <div className="inline-alert inline-alert--success">
          <Icon name="briefcase" size={17} />
          <span>
            Confirmed field work{data?.field_work_assignment?.title ? ` “${data.field_work_assignment.title}”` : ''} allows check-in and check-out outside the office network today.
            <small>Your IP ({data?.client_ip || 'unknown'}) is still recorded with attendance.</small>
          </span>
        </div>
      )}

      <div className="attendance-panel__metrics">
        <div className="attendance-metric">
          <span className="attendance-metric__icon">
            <Icon name="logout" size={16} />
          </span>
          <div>
            <span>Check in 1</span>
            <strong>{formatTime(attendance?.check_in_at)}</strong>
          </div>
        </div>
        <div className="attendance-metric">
          <span className="attendance-metric__icon attendance-metric__icon--cyan">
            <Icon name="logout" size={16} className="flip-x" />
          </span>
          <div>
            <span>Check out 1</span>
            <strong>{formatTime(attendance?.check_out_at)}</strong>
          </div>
        </div>
        <div className="attendance-metric">
          <span className="attendance-metric__icon">
            <Icon name="logout" size={16} />
          </span>
          <div>
            <span>Check in 2</span>
            <strong>{formatTime(attendance?.check_in_at_2)}</strong>
          </div>
        </div>
        <div className="attendance-metric">
          <span className="attendance-metric__icon attendance-metric__icon--cyan">
            <Icon name="logout" size={16} className="flip-x" />
          </span>
          <div>
            <span>Check out 2</span>
            <strong>{formatTime(attendance?.check_out_at_2)}</strong>
          </div>
        </div>
        <div className="attendance-metric">
          <span className="attendance-metric__icon attendance-metric__icon--violet">
            <Icon name="timer" size={16} />
          </span>
          <div>
            <span>Time worked</span>
            <strong>{minutesToHours(workedMinutes)}</strong>
          </div>
        </div>
      </div>

      <div className="attendance-panel__actions">
        <button
          type="button"
          className={`btn btn--primary btn--lg attendance-action ${!attendanceAllowed ? 'is-network-blocked' : ''}`.trim()}
          onClick={() => triggerAction('in')}
          disabled={!canCheckIn || submitting !== null}
        >
          {submitting === 'in' ? <ButtonSpinner size="sm" /> : <Icon name="check-circle" size={18} />}
          {!hasCheckedIn
            ? (submitting === 'in' ? 'Checking in…' : 'Check in 1')
            : !hasCheckedOut
              ? 'Checked in 1'
              : !hasCheckedIn2
                ? (submitting === 'in' ? 'Checking in…' : 'Check in 2')
                : 'Checked in 2'}
        </button>
        <button
          type="button"
          className={`btn btn--outline btn--lg attendance-action ${!attendanceAllowed ? 'is-network-blocked' : ''}`.trim()}
          onClick={() => triggerAction('out')}
          disabled={!canCheckOut || submitting !== null}
        >
          {submitting === 'out' ? <ButtonSpinner size="sm" /> : <Icon name="power" size={18} />}
          {!hasCheckedOut
            ? (submitting === 'out' ? 'Checking out…' : 'Check out 1')
            : !hasCheckedIn2
              ? 'Waiting for check in 2'
              : !hasCheckedOut2
                ? (submitting === 'out' ? 'Checking out…' : 'Check out 2')
                : 'Checked out 2'}
        </button>
        <div className="attendance-panel__tools">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowNotes((current) => !current)}>
            <Icon name="edit" size={15} />
            {notes ? 'Edit note' : 'Add note'}
          </button>
        </div>
      </div>

      {showNotes && (
        <TextArea
          rows={2}
          placeholder="Optional note for today's attendance…"
          value={notes}
          maxLength={500}
          onChange={(event) => setNotes(event.target.value)}
        />
      )}

      {hasCheckedOut2 && (
        <p className="attendance-panel__done">
          <Icon name="check-circle" size={15} />
          Attendance completed for today. Total recorded time: {minutesToHours(workedMinutes)}.
        </p>
      )}

      <Modal
        open={Boolean(networkAlert)}
        onClose={() => setNetworkAlert(null)}
        title={networkAlert?.title || 'Network not authorized'}
        icon="shield"
        size="sm"
        className="network-alert"
        footer={
          <>
            <button type="button" className="btn btn--outline" onClick={recheckNetwork}>
              <Icon name="refresh" size={15} />
              Recheck network
            </button>
            <button type="button" className="btn btn--primary" onClick={() => setNetworkAlert(null)}>
              Got it
            </button>
          </>
        }
      >
        <div className="inline-alert inline-alert--danger">
          <Icon name="alert-triangle" size={17} />
          <span>
            {networkAlert?.message}
            <small>Detected IP: {networkAlert?.ip}</small>
          </span>
        </div>
        <p className="network-alert__hint">
          Attendance is protected by company-IP restrictions. Connect to your office Wi-Fi, then recheck the
          network. If you are already on the office network, ask an administrator to add this IP address to
          the allowed list.
        </p>
      </Modal>
    </div>
  );
}
