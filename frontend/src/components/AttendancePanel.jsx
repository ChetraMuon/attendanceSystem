import React, { useEffect, useMemo, useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import useApi from '../hooks/useApi';
import useGeolocation from '../hooks/useGeolocation';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Icon from './Icon';
import Badge from './Badge';
import ButtonSpinner from './Spinner';
import MiniMap from './MiniMap';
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
  const toast = useToast();
  const { data, loading, error, refresh } = useApi('/attendance/status');
  const { position, error: locationError, loading: locating, request } = useGeolocation();
  const [submitting, setSubmitting] = useState(null);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [showMap, setShowMap] = useState(!compact);
  const pendingAction = useRef(null);

  const attendance = data?.attendance;
  const ipAuthorized = data?.ip_authorized;
  const status = attendance?.status;
  const checkInLocation = attendance?.locations?.find((location) => location.type === 'check_in');
  const checkOutLocation = attendance?.locations?.find((location) => location.type === 'check_out');
  const checkInLocation2 = attendance?.locations?.find((location) => location.type === 'check_in_2');
  const checkOutLocation2 = attendance?.locations?.find((location) => location.type === 'check_out_2');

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

  const submit = async (kind, currentPosition) => {
    if (!currentPosition) {
      toast.warning('Location is required. Allow location access and try again.');
      return;
    }

    setSubmitting(kind);
    try {
      const response = await api.post(`/attendance/check-${kind}`, {
        latitude: currentPosition.latitude,
        longitude: currentPosition.longitude,
        accuracy: currentPosition.accuracy ?? undefined,
        notes: notes || undefined,
        address: data?.office?.name || undefined,
      });
      toast.success(response.message || `Checked ${kind === 'in' ? 'in' : 'out'} successfully.`);
      setNotes('');
      setShowNotes(false);
      await refresh({ silent: true });
      await refreshUser?.();
      onChanged?.();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setSubmitting(null);
    }
  };

  const triggerAction = (kind) => {
    if (!ipAuthorized) {
      toast.error('Your current network is not authorized for attendance.');
      return;
    }
    if (position) {
      submit(kind, position);
      return;
    }
    pendingAction.current = kind;
    toast.info('Requesting your GPS location…', { title: 'Location needed' });
    request();
  };

  useEffect(() => {
    if (position && pendingAction.current && !submitting) {
      const kind = pendingAction.current;
      pendingAction.current = null;
      submit(kind, position);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position]);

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

  const mapLocation =
    checkOutLocation2 ||
    checkInLocation2 ||
    checkOutLocation ||
    checkInLocation ||
    (position ? { latitude: position.latitude, longitude: position.longitude } : null);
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
            {data?.work_start_time && (
              <>
                {' '}
                · {formatTime(data.work_start_time)} – {formatTime(data.work_end_time)}
              </>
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
          className={`network-inline ${ipAuthorized ? 'is-authorized' : 'is-restricted'}`.trim()}
          onClick={() => refresh()}
          title="Re-check this device's network"
        >
          <span />
          {ipAuthorized ? 'Network verified' : 'Unauthorized network'}
          <Icon name="refresh" size={12} />
        </button>
      </div>

      {!ipAuthorized && (
        <div className="inline-alert inline-alert--warning">
          <Icon name="shield" size={17} />
          <span>
            Attendance is restricted to company networks. Connect to an authorized office network to check in or out.
            <small>Detected IP: {data?.client_ip || 'unknown'}</small>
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
          className="btn btn--primary btn--lg attendance-action"
          onClick={() => triggerAction('in')}
          disabled={!canCheckIn || !ipAuthorized || submitting !== null}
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
          className="btn btn--outline btn--lg attendance-action"
          onClick={() => triggerAction('out')}
          disabled={!canCheckOut || !ipAuthorized || submitting !== null}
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
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowMap((current) => !current)}>
            <Icon name="map" size={15} />
            {showMap ? 'Hide map' : 'View map'}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={request}
            disabled={locating}
            title={position ? 'Refresh GPS position' : 'Capture GPS position'}
          >
            <Icon name="crosshair" size={15} className={locating ? 'spin' : ''} />
            {position ? 'GPS ready' : 'Get GPS'}
          </button>
        </div>
      </div>

      {locationError && (
        <div className="inline-alert inline-alert--warning">
          <Icon name="alert-triangle" size={16} />
          <span>{locationError}</span>
        </div>
      )}

      {showNotes && (
        <TextArea
          rows={2}
          placeholder="Optional note for today's attendance…"
          value={notes}
          maxLength={500}
          onChange={(event) => setNotes(event.target.value)}
        />
      )}

      {showMap && (
        <MiniMap
          latitude={mapLocation?.latitude}
          longitude={mapLocation?.longitude}
          label={mapLocation ? 'Attendance location' : 'Current GPS position'}
          height={compact ? 160 : 210}
          className="attendance-panel__map"
        />
      )}

      {hasCheckedOut2 && (
        <p className="attendance-panel__done">
          <Icon name="check-circle" size={15} />
          Attendance completed for today. Total recorded time: {minutesToHours(workedMinutes)}.
          {checkOutLocation?.address ? ` · ${checkOutLocation.address}` : ''}
        </p>
      )}
    </div>
  );
}
