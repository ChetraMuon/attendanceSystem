import React, { useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage, getValidationErrors } from '../api/client';
import useApi from '../hooks/useApi';
import useDebounce from '../hooks/useDebounce';
import { buildQuery, navigate, useHashRoute } from '../hooks/useHashRoute';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import SearchInput from '../components/SearchInput';
import Pagination from '../components/Pagination';
import Badge from '../components/Badge';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Spinner, { TableSkeleton } from '../components/Spinner';
import { ErrorBlock } from '../components/DataState';
import { Field, SelectInput, TextArea, TextInput } from '../components/FormField';
import LocationCapture from '../components/LocationCapture';
import PhotoUploader from '../components/PhotoUploader';
import SecureImage from '../components/SecureImage';
import MiniMap from '../components/MiniMap';
import {
  formatDate,
  formatDateTime,
  formatTimeRange,
  todayISO,
  REQUEST_TYPE_LABELS,
} from '../utils/format';

const STATUS_TABS = [
  { value: '', label: 'All requests' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

const EMPTY_LOCATION = { latitude: '', longitude: '', accuracy: null, address: '' };

function NewRequestModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const { reference } = useAppData();
  const [form, setForm] = useState({
    type: 'personal',
    request_date: todayISO(),
    start_time: '',
    end_time: '',
    reason: '',
    description: '',
  });
  const [location, setLocation] = useState(EMPTY_LOCATION);
  const [photos, setPhotos] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      type: 'personal',
      request_date: todayISO(),
      start_time: '',
      end_time: '',
      reason: '',
      description: '',
    });
    setLocation(EMPTY_LOCATION);
    setPhotos([]);
    setErrors({});
  }, [open]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event?.target ? event.target.value : event }));

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.start_time || !form.end_time) nextErrors.end_time = 'Select a start and end time.';
    if (form.start_time && form.end_time && form.end_time <= form.start_time) nextErrors.end_time = 'The end time must be after the start time.';
    if (!form.reason.trim()) nextErrors.reason = 'A short reason is required.';
    if (location.latitude === '' || location.longitude === '') {
      nextErrors.location = 'Capture your GPS location before submitting.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value !== '' && value !== null) payload.append(key, value);
      });
      payload.append('latitude', String(location.latitude));
      payload.append('longitude', String(location.longitude));
      if (location.accuracy !== null && location.accuracy !== '') payload.append('accuracy', String(location.accuracy));
      if (location.address) payload.append('location_address', location.address);
      photos.forEach((photo) => payload.append('photos[]', photo));

      const response = await api.post('/permission-requests', payload);
      toast.success(response.message || 'Permission request submitted.');
      onCreated?.(response.data);
      onClose();
    } catch (error) {
      setErrors({ ...getValidationErrors(error), location: error.response?.data?.errors?.latitude?.[0] });
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="File a permission request"
      subtitle="Time away from work is reviewed by your office or department manager."
      eyebrow="Permission request"
      icon="file-text"
      size="lg"
      dismissible={!saving}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="permission-request-form" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner size="sm" /> : <Icon name="check" size={16} />}
            {saving ? 'Submitting…' : 'Submit request'}
          </button>
        </>
      }
    >
      <form id="permission-request-form" onSubmit={submit} className="form-grid">
        <Field label="Request type" htmlFor="type" required error={errors.type}>
          <SelectInput
            id="type"
            value={form.type}
            onChange={set('type')}
            options={(reference.request_types || []).map((type) => ({ value: type.value, label: type.label }))}
          />
        </Field>
        <Field label="Request date" htmlFor="request_date" required error={errors.request_date}>
          <input
            id="request_date"
            type="date"
            className="input"
            value={form.request_date}
            min={todayISO()}
            onChange={set('request_date')}
          />
        </Field>
        <Field label="Start time" htmlFor="start_time" required error={errors.start_time}>
          <input id="start_time" type="time" className="input" value={form.start_time} onChange={set('start_time')} />
        </Field>
        <Field label="End time" htmlFor="end_time" required error={errors.end_time}>
          <input id="end_time" type="time" className="input" value={form.end_time} min={form.start_time} onChange={set('end_time')} />
        </Field>
        <Field label="Reason" htmlFor="reason" required error={errors.reason} span>
          <TextInput
            id="reason"
            type="text"
            placeholder="e.g. Medical check-up, bank appointment…"
            value={form.reason}
            maxLength={255}
            onChange={set('reason')}
          />
        </Field>
        <Field
          label="Details"
          htmlFor="description"
          error={errors.description}
          hint="Add context that helps your approver decide. Do not include sensitive medical details."
          span
        >
          <TextArea
            id="description"
            rows={3}
            placeholder="Explain the reason for this request…"
            value={form.description}
            maxLength={2000}
            onChange={set('description')}
          />
        </Field>

        <div className="field field--span">
          <span className="field__label">
            GPS location <span className="field__required">*</span>
          </span>
          <LocationCapture value={location} onChange={setLocation} />
          {errors.location && (
            <p className="field__error">
              <Icon name="alert-circle" size={13} />
              {errors.location}
            </p>
          )}
        </div>

        <div className="field field--span">
          <span className="field__label">Supporting photos</span>
          <PhotoUploader files={photos} onChange={setPhotos} />
        </div>
      </form>
    </Modal>
  );
}

function Lightbox({ src, open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Supporting evidence" icon="image" size="lg" className="lightbox-modal">
      {src && <SecureImage src={src} alt="Supporting evidence" className="lightbox-image" />}
    </Modal>
  );
}

function RequestDetailModal({ request, open, onClose, canApprove, onReviewed }) {
  const toast = useToast();
  const [comment, setComment] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [commentError, setCommentError] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    setComment('');
    setCommentError(null);
    setActionLoading(null);
  }, [request?.id, open]);

  if (!request) return null;

  const review = async (action) => {
    if (action === 'reject' && !comment.trim()) {
      setCommentError('A rejection comment is required.');
      return;
    }

    setActionLoading(action);
    setCommentError(null);
    try {
      const response = await api.put(`/permission-requests/${request.id}/${action}`, {
        comment: comment.trim() || undefined,
      });
      toast.success(response.message || `Request ${action === 'approve' ? 'approved' : 'rejected'}.`);
      onReviewed?.(response.data);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setCommentError(getValidationErrors(error).comment || null);
    } finally {
      setActionLoading(null);
    }
  };

  const location = request.latitude && request.longitude
    ? { latitude: request.latitude, longitude: request.longitude }
    : null;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Permission request"
        subtitle={`Submitted ${formatDateTime(request.submitted_at || request.created_at)}`}
        eyebrow={REQUEST_TYPE_LABELS[request.type] || request.type}
        icon="file-text"
        size="lg"
        dismissible={!actionLoading}
        footer={
          request.status === 'pending' && canApprove ? (
            <>
              <button type="button" className="btn btn--ghost" onClick={() => review('reject')} disabled={Boolean(actionLoading)}>
                {actionLoading === 'reject' ? <Spinner size="sm" /> : <Icon name="x" size={16} />}
                Reject
              </button>
              <button type="button" className="btn btn--primary" onClick={() => review('approve')} disabled={Boolean(actionLoading)}>
                {actionLoading === 'approve' ? <Spinner size="sm" /> : <Icon name="check" size={16} />}
                Approve request
              </button>
            </>
          ) : (
            <button type="button" className="btn btn--outline" onClick={onClose}>
              Close
            </button>
          )
        }
      >
        <div className="request-detail__person">
          <Avatar name={request.user?.name || 'Staff'} size="lg" />
          <div>
            <h3>{request.user?.name || 'Staff member'}</h3>
            <p>
              {request.user?.employee_code ? `${request.user.employee_code} · ` : ''}
              {request.office?.name || request.user?.office?.name || 'No office'}
            </p>
          </div>
          <Badge status={request.status} dot />
        </div>

        <div className="detail-grid detail-grid--stats">
          <div className="detail-stat">
            <span>Date</span>
            <strong>{formatDate(request.request_date)}</strong>
            <small>{REQUEST_TYPE_LABELS[request.type] || request.type}</small>
          </div>
          <div className="detail-stat">
            <span>Time away</span>
            <strong>{formatTimeRange(request.start_time, request.end_time)}</strong>
            <small>Requested window</small>
          </div>
          <div className="detail-stat">
            <span>Department</span>
            <strong>{request.department?.name || request.user?.department?.name || '—'}</strong>
            <small>{request.office?.name || request.user?.office?.name || '—'}</small>
          </div>
          <div className="detail-stat">
            <span>Reviewer</span>
            <strong>{request.reviewer?.name || 'Awaiting review'}</strong>
            <small>{request.reviewed_at ? formatDateTime(request.reviewed_at) : 'Not reviewed yet'}</small>
          </div>
        </div>

        <div className="detail-block">
          <h4>Reason</h4>
          <p className="detail-block__strong">{request.reason}</p>
          {request.description && <p>{request.description}</p>}
        </div>

        {request.review_comment && (
          <div className={`detail-block detail-block--comment ${request.status === 'rejected' ? 'is-rejected' : ''}`}>
            <h4>{request.status === 'rejected' ? 'Rejection comment' : 'Approval comment'}</h4>
            <p>{request.review_comment}</p>
          </div>
        )}

        <div className="detail-grid">
          <div className="detail-block">
            <h4>Location evidence</h4>
            {location ? (
              <MiniMap latitude={location.latitude} longitude={location.longitude} label={request.location_address || 'Request location'} height={190} />
            ) : (
              <p className="cell-muted">No coordinates were attached to this request.</p>
            )}
            {request.location_address && (
              <p className="detail-block__muted">
                <Icon name="map-pin" size={14} />
                {request.location_address}
              </p>
            )}
          </div>

          <div className="detail-block">
            <h4>Approval trail</h4>
            {(request.approvals || []).length ? (
              <ul className="approval-trail">
                {request.approvals.map((approval) => (
                  <li key={approval.id}>
                    <span className={`approval-trail__dot approval-trail__dot--${approval.action}`}>
                      <Icon name={approval.action === 'approved' ? 'check' : 'x'} size={11} />
                    </span>
                    <div>
                      <strong>{approval.approver?.name || 'Reviewer'} {approval.action} this request</strong>
                      <small>{formatDateTime(approval.created_at)}</small>
                      {approval.comment && <p>{approval.comment}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="cell-muted">No review action has been recorded yet.</p>
            )}

            {request.status === 'pending' && canApprove && (
              <Field
                label="Review comment"
                hint="Required when rejecting. Optional when approving."
                error={commentError}
              >
                <TextArea
                  rows={3}
                  placeholder="Add context for the requester…"
                  value={comment}
                  maxLength={1000}
                  onChange={(event) => setComment(event.target.value)}
                />
              </Field>
            )}
          </div>
        </div>

        <div className="detail-block">
          <h4>Supporting photos</h4>
          {(request.photos || []).length ? (
            <div className="photo-grid">
              {request.photos.map((photo) => (
                <SecureImage
                  key={photo.id}
                  src={photo.url}
                  alt={photo.original_name || 'Supporting photo'}
                  className="photo-grid__image"
                  onClick={() => setLightbox(photo)}
                />
              ))}
            </div>
          ) : (
            <p className="cell-muted">No photos were attached.</p>
          )}
        </div>
      </Modal>

      <Lightbox src={lightbox?.url} open={Boolean(lightbox)} onClose={() => setLightbox(null)} />
    </>
  );
}

export default function PermissionRequests() {
  const { hasPermission } = useAuth();
  const { reference } = useAppData();
  const { query } = useHashRoute();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const debouncedSearch = useDebounce(search);

  const url = `/permission-requests${buildQuery({
    page,
    per_page: 15,
    status: status || undefined,
    type: type || undefined,
    search: debouncedSearch || undefined,
    date_from: from || undefined,
    date_to: to || undefined,
  })}`;
  const { data, meta, loading, error, refresh } = useApi(url);

  useEffect(() => {
    setPage(1);
  }, [status, type, debouncedSearch, from, to]);

  useEffect(() => {
    if (query.get('new') === '1' && hasPermission('submit_permission_requests')) {
      setFormOpen(true);
    }
  }, [query, hasPermission]);

  const canApprove = hasPermission('approve_permission_requests');
  const requests = data || [];

  const handleCreated = () => {
    refresh();
    navigate('/permission-requests', { replace: true });
  };

  const handleReviewed = () => {
    refresh();
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Permission requests"
        title="Time-away requests"
        description="Submit, review and audit personal or medical time-away requests with GPS and photo evidence."
        actions={
          hasPermission('submit_permission_requests') ? (
            <button type="button" className="btn btn--primary" onClick={() => setFormOpen(true)}>
              <Icon name="plus" size={16} />
              New request
            </button>
          ) : null
        }
      />

      <SectionCard
        title="Requests"
        subtitle={meta ? `${meta.total} request${meta.total === 1 ? '' : 's'} in this view` : 'Loading requests…'}
        icon="file-text"
        flush
      >
        <div className="request-toolbar">
          <div className="segmented segmented--tabs" role="tablist" aria-label="Request status">
            {STATUS_TABS.map((tab) => (
              <button
                type="button"
                key={tab.value}
                role="tab"
                aria-selected={status === tab.value}
                className={status === tab.value ? 'is-active' : ''}
                onClick={() => setStatus(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="filters-bar filters-bar--wrap">
            <SearchInput value={search} onChange={setSearch} placeholder="Search staff or employee code…" />
            <Field label="Type">
              <SelectInput value={type} onChange={(event) => setType(event.target.value)} placeholder="All types">
                {(reference.request_types || []).map((item) => (
                  <option value={item.value} key={item.value}>{item.label}</option>
                ))}
              </SelectInput>
            </Field>
            <Field label="From">
              <input type="date" className="input" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
            </Field>
            <Field label="To">
              <input type="date" className="input" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
            </Field>
            <button type="button" className="btn btn--outline btn--sm filters-bar__button" onClick={() => refresh()}>
              <Icon name="refresh" size={15} className={loading ? 'spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {loading && !data && <TableSkeleton rows={8} columns={6} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
        {!loading && !error && requests.length === 0 && (
          <EmptyState
            icon="file-text"
            title="No permission requests"
            description={status === 'pending' ? 'Everything is reviewed. Pending requests will appear here.' : 'Try adjusting the filters or submit a new request.'}
            action={
              hasPermission('submit_permission_requests') ? (
                <button type="button" className="btn btn--primary btn--sm" onClick={() => setFormOpen(true)}>
                  <Icon name="plus" size={15} /> New request
                </button>
              ) : null
            }
          />
        )}

        {requests.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table data-table--requests">
                <thead>
                  <tr>
                    <th>Requester</th>
                    <th>Type</th>
                    <th>Date & time</th>
                    <th>Reason</th>
                    <th>Evidence</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td>
                        <div className="table-person">
                          <Avatar name={request.user?.name || 'Staff'} size="xs" />
                          <div>
                            <strong>{request.user?.name || '—'}</strong>
                            <small>{request.user?.employee_code || request.office?.name || '—'}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge tone="blue">{REQUEST_TYPE_LABELS[request.type] || request.type}</Badge>
                      </td>
                      <td>
                        <strong className="cell-primary">{formatDate(request.request_date)}</strong>
                        <small className="cell-sub">{formatTimeRange(request.start_time, request.end_time)}</small>
                      </td>
                      <td className="cell-reason">{request.reason}</td>
                      <td>
                        <span className="evidence-chips">
                          {request.photos?.length > 0 && (
                            <span className="evidence-chip">
                              <Icon name="camera" size={13} />
                              {request.photos.length}
                            </span>
                          )}
                          {request.latitude && (
                            <span className="evidence-chip">
                              <Icon name="map-pin" size={13} />
                              GPS
                            </span>
                          )}
                          {!request.photos?.length && !request.latitude && <span className="cell-muted">—</span>}
                        </span>
                      </td>
                      <td>{formatDateTime(request.submitted_at || request.created_at, { hour: '2-digit', minute: '2-digit' })}</td>
                      <td><Badge status={request.status} dot /></td>
                      <td className="cell-actions">
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => setSelected(request)}
                        >
                          <Icon name="eye" size={15} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </SectionCard>

      {hasPermission('submit_permission_requests') && (
        <NewRequestModal
          open={formOpen}
          onClose={() => {
            setFormOpen(false);
            navigate('/permission-requests', { replace: true });
          }}
          onCreated={handleCreated}
        />
      )}

      <RequestDetailModal
        request={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        canApprove={canApprove}
        onReviewed={handleReviewed}
      />
    </div>
  );
}
