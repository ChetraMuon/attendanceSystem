import React, { useEffect, useState } from 'react';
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
import PhotoUploader from '../components/PhotoUploader';
import SecureImage from '../components/SecureImage';
import { formatDate, formatDateTime, formatTimeRange, todayISO } from '../utils/format';

const STATUS_TABS = [
  { value: '', label: 'All requests' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

function AssignmentTitlesModal({ open, onClose, onChanged }) {
  const toast = useToast();
  const { data: titles, loading, error, refresh } = useApi(open ? '/assignment-titles' : null);
  const [title, setTitle] = useState('');
  const [titleError, setTitleError] = useState('');
  const [saving, setSaving] = useState(false);

  const createTitle = async (event) => {
    event.preventDefault();
    setSaving(true);
    setTitleError('');
    try {
      const response = await api.post('/assignment-titles', { title: title.trim() });
      toast.success(response.message || 'Assignment title created.');
      setTitle('');
      await refresh();
      onChanged?.();
    } catch (requestError) {
      setTitleError(getValidationErrors(requestError).title || getErrorMessage(requestError));
      toast.error(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Department assignment titles"
      subtitle="Create reusable titles for staff field-work assignments in your department."
      eyebrow="Field work"
      icon="briefcase"
      size="md"
      dismissible={!saving}
    >
      <form className="form-grid" onSubmit={createTitle}>
        <Field label="Assignment title" required error={titleError} span>
          <TextInput
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Client site visit"
            maxLength={150}
            required
          />
        </Field>
        <div className="form-actions field--span">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner size="sm" /> : <Icon name="plus" size={16} />}
            {saving ? 'Creating…' : 'Create title'}
          </button>
        </div>
      </form>

      <div className="detail-block" style={{ marginTop: 16 }}>
        <h4>Available titles</h4>
        {loading && <p className="cell-muted">Loading assignment titles…</p>}
        {error && <p className="field__error">{error}</p>}
        {!loading && !error && !(titles || []).length && <p className="cell-muted">No titles created yet.</p>}
        {(titles || []).map((item) => (
          <p className="detail-block__muted" key={item.id}>{item.title}</p>
        ))}
      </div>
    </Modal>
  );
}

function NewFieldWorkModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const { user } = useAuth();
  const { reference, refreshReference } = useAppData();
  const [form, setForm] = useState({
    user_id: '',
    assignment_title_id: '',
    destination: '',
    work_date: todayISO(),
    start_time: '',
    expected_end_time: '',
    description: '',
  });
  const [photos, setPhotos] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      user_id: '',
      assignment_title_id: '',
      destination: '',
      work_date: todayISO(),
      start_time: '',
      expected_end_time: '',
      description: '',
    });
    setPhotos([]);
    setErrors({});
  }, [open]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.start_time || !form.expected_end_time) nextErrors.expected_end_time = 'Select a start and expected end time.';
    if (user?.level !== 'staff' && !form.user_id) nextErrors.user_id = 'Select the staff member assigned to this field work.';
    if (user?.level !== 'staff' && !form.assignment_title_id) nextErrors.assignment_title_id = 'Select an assignment title.';
    if (form.start_time && form.expected_end_time && form.expected_end_time <= form.start_time) {
      nextErrors.expected_end_time = 'The end time must be after the start time.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value !== '' && value !== null) payload.append(key, value);
      });
      photos.forEach((photo) => payload.append('photos[]', photo));

      const response = await api.post('/field-work', payload);
      await refreshReference(true);
      toast.success(response.message || (user?.level === 'staff'
        ? 'Field work request submitted.'
        : 'Field work request sent to staff.'));
      onCreated?.(response.data);
      onClose();
    } catch (error) {
      setErrors(getValidationErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Field work"
      title={user?.level === 'staff' ? 'File a field work request' : 'Send field work request'}
      subtitle={user?.level === 'staff'
        ? 'Off-site assignments are reviewed by your office or department manager.'
        : 'Select a staff member and send an off-site assignment for confirmation.'}
      icon="map-pin"
      size="lg"
      dismissible={!saving}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="field-work-form" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner size="sm" /> : <Icon name="check" size={16} />}
            {saving ? 'Sending…' : user?.level === 'staff' ? 'Submit request' : 'Send request'}
          </button>
        </>
      }
    >
      <form id="field-work-form" className="form-grid" onSubmit={submit}>
        {user?.level !== 'staff' && (
          <Field
            label={user?.level === 'department' ? 'Assign to department staff' : 'Assign to staff'}
            required
            error={errors.user_id}
            hint={user?.level === 'department' ? 'Only active staff assigned to your department can be selected.' : undefined}
            span
          >
            <SelectInput
              value={form.user_id}
              onChange={(event) => setForm((current) => ({
                ...current,
                user_id: event.target.value,
                assignment_title_id: '',
              }))}
              placeholder="Select staff member"
              required
            >
              {(reference.staff || []).map((staff) => (
                <option value={staff.id} key={staff.id}>
                  {staff.name}{staff.employee_code ? ` · ${staff.employee_code}` : ''}
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
        <Field label="Assignment title" required error={errors.assignment_title_id} span>
          <SelectInput
            value={form.assignment_title_id}
            onChange={set('assignment_title_id')}
            placeholder="Select an assignment title"
            required
          >
            {(reference.assignment_titles || [])
              .filter((item) => {
                if (user?.level === 'admin') {
                  const selectedStaff = reference.staff.find((staff) => String(staff.id) === form.user_id);
                  return selectedStaff && Number(item.department_id) === Number(selectedStaff.department_id);
                }
                return Number(item.department_id) === Number(user?.department_id);
              })
              .map((item) => (
                <option value={item.id} key={item.id}>{item.title}</option>
              ))}
          </SelectInput>
        </Field>
        <Field label="Destination" required error={errors.destination} span>
          <TextInput
            value={form.destination}
            onChange={set('destination')}
            placeholder="Full address or site name"
            maxLength={255}
            required
          />
        </Field>
        <Field label="Work date" required error={errors.work_date}>
          <input type="date" className="input" value={form.work_date} min={todayISO()} onChange={set('work_date')} required />
        </Field>
        <Field label="Start time" required error={errors.start_time}>
          <input type="time" className="input" value={form.start_time} onChange={set('start_time')} required />
        </Field>
        <Field label="Expected end time" required error={errors.expected_end_time}>
          <input
            type="time"
            className="input"
            value={form.expected_end_time}
            min={form.start_time || undefined}
            onChange={set('expected_end_time')}
            required
          />
        </Field>
        <Field label="Description" error={errors.description} span hint="What will you be doing on site?">
          <TextArea
            rows={3}
            value={form.description}
            onChange={set('description')}
            placeholder="Describe the assignment, client and expected output…"
            maxLength={2000}
          />
        </Field>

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
    <Modal open={open} onClose={onClose} title="Field work evidence" icon="image" size="lg" className="lightbox-modal">
      {src && <SecureImage src={src} alt="Field work evidence" className="lightbox-image" />}
    </Modal>
  );
}

function FieldWorkDetail({ request, open, onClose, canApprove, onReviewed, currentUserId }) {
  const toast = useToast();
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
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
      const response = await api.put(`/field-work/${request.id}/${action}`, {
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

  const confirm = async () => {
    setActionLoading('confirm');
    setCommentError(null);
    try {
      const response = await api.put(`/field-work/${request.id}/confirm`);
      toast.success(response.message || 'Field work assignment confirmed.');
      onReviewed?.(response.data);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  };

  const isAssignedRequest = Boolean(request.assigned_by);
  const canConfirm = isAssignedRequest
    && request.status === 'pending'
    && request.user_id === currentUserId;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        eyebrow="Field work request"
        title={request.title}
        subtitle={`${request.destination} · ${formatDate(request.work_date)}`}
        icon="map-pin"
        size="lg"
        dismissible={!actionLoading}
        footer={
          canConfirm ? (
            <button type="button" className="btn btn--primary" onClick={confirm} disabled={Boolean(actionLoading)}>
              {actionLoading === 'confirm' ? <Spinner size="sm" /> : <Icon name="check" size={16} />}
              Confirm assignment
            </button>
          ) : request.status === 'pending' && canApprove && !isAssignedRequest ? (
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
          <Avatar name={request.user?.name || 'Staff'} src={request.user?.avatar_url} size="lg" />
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
            <span>Work date</span>
            <strong>{formatDate(request.work_date)}</strong>
            <small>{request.office?.name || '—'}</small>
          </div>
          <div className="detail-stat">
            <span>Schedule</span>
            <strong>{formatTimeRange(request.start_time, request.expected_end_time)}</strong>
            <small>Expected on-site window</small>
          </div>
          <div className="detail-stat">
            <span>Department</span>
            <strong>{request.department?.name || request.user?.department?.name || '—'}</strong>
            <small>Submitted {formatDateTime(request.submitted_at || request.created_at)}</small>
          </div>
          <div className="detail-stat">
            <span>{request.assigned_by ? 'Assigned / confirmed' : 'Reviewer'}</span>
            <strong>{request.assigned_by_user?.name ? `${request.assigned_by_user.name} · ${request.reviewer?.name || 'Awaiting staff confirmation'}` : (request.reviewer?.name || 'Awaiting review')}</strong>
            <small>{request.reviewed_at ? formatDateTime(request.reviewed_at) : 'Awaiting confirmation'}</small>
          </div>
        </div>

        <div className="detail-block">
          <h4>Destination</h4>
          <p className="detail-block__strong">
            <Icon name="map-pin" size={15} />
            {request.destination}
          </p>
        </div>

        {request.description && (
          <div className="detail-block">
            <h4>Assignment details</h4>
            <p>{request.description}</p>
          </div>
        )}

        {request.review_comment && (
          <div className={`detail-block detail-block--comment ${request.status === 'rejected' ? 'is-rejected' : ''}`}>
            <h4>{request.status === 'rejected' ? 'Rejection comment' : 'Approval comment'}</h4>
            <p>{request.review_comment}</p>
          </div>
        )}

        <div className="detail-grid">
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
                      <strong>
                        {approval.approver?.name || 'Reviewer'} {approval.action} this request
                      </strong>
                      <small>{formatDateTime(approval.created_at)}</small>
                      {approval.comment && <p>{approval.comment}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="cell-muted">No review action has been recorded yet.</p>
            )}

            {request.status === 'pending' && canApprove && !request.assigned_by && (
              <Field label="Review comment" hint="Required when rejecting. Optional when approving." error={commentError}>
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
                  alt={photo.original_name || 'Field work photo'}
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

export default function FieldWork() {
  const { user, hasPermission } = useAuth();
  const { reference, refreshReference } = useAppData();
  const { query } = useHashRoute();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [titlesOpen, setTitlesOpen] = useState(false);
  const debouncedSearch = useDebounce(search);

  const url = `/field-work${buildQuery({
    page,
    per_page: 15,
    status: status || undefined,
    search: debouncedSearch || undefined,
    date_from: from || undefined,
    date_to: to || undefined,
    office_id: officeId || undefined,
  })}`;
  const { data, meta, loading, error, refresh } = useApi(url);

  useEffect(() => {
    setPage(1);
  }, [status, debouncedSearch, from, to, officeId]);

  useEffect(() => {
    const preset = query.get('status');
    if (preset) setStatus(preset);
    if (query.get('new') === '1' && hasPermission('submit_field_work')) setFormOpen(true);
  }, [query, hasPermission]);

  const canApprove = hasPermission('approve_field_work');
  const requests = data || [];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Field work"
        title="Off-site assignments"
        description="File or assign field work and review schedules and approval trails."
        actions={
          user?.level !== 'staff' ? (
            <>
              {user?.level === 'department' && (
                <button type="button" className="btn btn--outline" onClick={() => setTitlesOpen(true)}>
                  <Icon name="briefcase" size={16} />
                  Assignment titles
                </button>
              )}
              {hasPermission('submit_field_work') && (
                <button type="button" className="btn btn--primary" onClick={() => setFormOpen(true)}>
                  <Icon name="plus" size={16} />
                  Assign field work
                </button>
              )}
            </>
          ) : null
        }
        meta={
          <span className="scope-chip">
            <Icon name="map-pin" size={13} />
            {meta ? `${meta.total} request${meta.total === 1 ? '' : 's'}` : 'Loading requests…'}
          </span>
        }
      />

      <SectionCard title="Field work requests" subtitle="Assignments in your organizational scope" icon="map-pin" flush>
        <div className="request-toolbar">
          <div className="segmented segmented--tabs" role="tablist" aria-label="Field work status">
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
            <SearchInput value={search} onChange={setSearch} placeholder="Search title, destination or staff…" />
            <Field label="Office">
              <SelectInput value={officeId} onChange={(event) => setOfficeId(event.target.value)} placeholder="All offices">
                {reference.offices.map((office) => (
                  <option value={office.id} key={office.id}>
                    {office.name}
                  </option>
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
            icon="map-pin"
            title="No field work requests"
            description={status === 'pending'
              ? 'Everything is reviewed. New assignments will appear here.'
              : 'Try adjusting the filters or create a new field work assignment.'}
            action={
              (user?.level !== 'staff' && hasPermission('submit_field_work')) ? (
                <button type="button" className="btn btn--primary btn--sm" onClick={() => setFormOpen(true)}>
                  <Icon name="plus" size={15} /> {user?.level === 'staff' ? 'New request' : 'Assign field work'}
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
                    <th>Staff</th>
                    <th>Assignment</th>
                    <th>Destination</th>
                    <th>Schedule</th>
                    <th>Evidence</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td>
                        <div className="table-person">
                          <Avatar name={request.user?.name || 'Staff'} src={request.user?.avatar_url} size="xs" />
                          <div>
                            <strong>{request.user?.name || '—'}</strong>
                            <small>{request.user?.employee_code || request.office?.name || '—'}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong className="cell-primary">{request.title}</strong>
                        <small className="cell-sub">{request.department?.name || 'No department'}</small>
                      </td>
                      <td className="cell-reason">{request.destination}</td>
                      <td>
                        <strong className="cell-primary">{formatDate(request.work_date)}</strong>
                        <small className="cell-sub">{formatTimeRange(request.start_time, request.expected_end_time)}</small>
                      </td>
                      <td>
                        <span className="evidence-chips">
                          {request.photos?.length > 0 && (
                            <span className="evidence-chip">
                              <Icon name="camera" size={13} />
                              {request.photos.length}
                            </span>
                          )}
                          {!request.photos?.length && <span className="cell-muted">—</span>}
                        </span>
                      </td>
                      <td>
                        <Badge status={request.status} dot />
                      </td>
                      <td className="cell-actions">
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSelected(request)}>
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

      {(user?.level !== 'staff' && hasPermission('submit_field_work')) && (
        <NewFieldWorkModal
          open={formOpen}
          onClose={() => {
            setFormOpen(false);
            navigate('/field-work', { replace: true });
          }}
          onCreated={() => refresh()}
        />
      )}

      {user?.level === 'department' && (
        <AssignmentTitlesModal
          open={titlesOpen}
          onClose={() => setTitlesOpen(false)}
          onChanged={() => refreshReference(true)}
        />
      )}

      <FieldWorkDetail
        request={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        canApprove={canApprove}
        onReviewed={() => refresh()}
        currentUserId={user?.id}
      />
    </div>
  );
}
