import React, { useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage, getValidationErrors } from '../api/client';
import useApi from '../hooks/useApi';
import useDebounce from '../hooks/useDebounce';
import { buildQuery } from '../hooks/useHashRoute';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import SearchInput from '../components/SearchInput';
import Pagination from '../components/Pagination';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';
import ConfirmDialog from '../components/ConfirmDialog';
import { ErrorBlock } from '../components/DataState';
import { TableSkeleton } from '../components/Spinner';
import { Field, SelectInput, TextInput, Toggle } from '../components/FormField';
import { formatTimeRange } from '../utils/format';

const EMPTY = {
  department_id: '',
  name: '',
  code: '',
  address: '',
  city: '',
  phone: '',
  email: '',
  morning_start_time: '08:00',
  morning_end_time: '12:00',
  afternoon_start_time: '13:00',
  afternoon_end_time: '17:00',
  is_active: true,
};

function OfficeForm({ open, onClose, office, onSaved }) {
  const { user } = useAuth();
  const { reference } = useAppData();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (office) {
      setForm({
        ...EMPTY,
        ...office,
        department_id: office.department_id || office.department?.id || '',
        morning_start_time: office.morning_start_time || office.work_start_time || EMPTY.morning_start_time,
        morning_end_time: office.morning_end_time || EMPTY.morning_end_time,
        afternoon_start_time: office.afternoon_start_time || EMPTY.afternoon_start_time,
        afternoon_end_time: office.afternoon_end_time || office.work_end_time || EMPTY.afternoon_end_time,
      });
    } else {
      setForm({ ...EMPTY, department_id: user?.department_id || '' });
    }
    setErrors({});
  }, [open, office, user?.department_id]);

  const set = (key) => (event) => {
    const value = event?.target?.type === 'checkbox' ? event.target.checked : event?.target?.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});

    const payload = {
      department_id: form.department_id ? Number(form.department_id) : null,
      name: form.name.trim(),
      code: form.code.trim(),
      address: form.address?.trim() || null,
      city: form.city?.trim() || null,
      phone: form.phone?.trim() || null,
      email: form.email?.trim() || null,
      morning_start_time: form.morning_start_time || null,
      morning_end_time: form.morning_end_time || null,
      afternoon_start_time: form.afternoon_start_time || null,
      afternoon_end_time: form.afternoon_end_time || null,
      is_active: Boolean(form.is_active),
    };

    try {
      const response = office
        ? await api.put(`/offices/${office.id}`, payload)
        : await api.post('/offices', payload);
      toast.success(response.message || 'Office saved.');
      onSaved?.(response.data);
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
      eyebrow="Organization"
      title={office ? `Edit ${office.name}` : 'Add office'}
      subtitle="Offices define work schedules, staff placement and authorized networks."
      icon="briefcase"
      size="lg"
      dismissible={!saving}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="office-form" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner size="sm" /> : <Icon name="save" size={16} />}
            {saving ? 'Saving…' : 'Save office'}
          </button>
        </>
      }
    >
      <form id="office-form" className="form-grid" onSubmit={submit}>
        <Field label="Department" required error={errors.department_id}>
          <SelectInput
            value={form.department_id}
            onChange={set('department_id')}
            placeholder="Select department"
            disabled={user?.level === 'department'}
          >
            {reference.departments.map((department) => (
              <option value={department.id} key={department.id}>
                {department.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Office name" required error={errors.name}>
          <TextInput value={form.name} onChange={set('name')} placeholder="e.g. Makati HQ" maxLength={120} required />
        </Field>
        <Field label="Code" required error={errors.code} hint="Unique office code, e.g. MKT-HQ.">
          <TextInput value={form.code} onChange={set('code')} placeholder="MKT-HQ" maxLength={40} required />
        </Field>
        <Field label="City" error={errors.city}>
          <TextInput value={form.city} onChange={set('city')} placeholder="Makati City" maxLength={100} />
        </Field>
        <Field label="Email" error={errors.email}>
          <TextInput type="email" value={form.email} onChange={set('email')} placeholder="office@company.com" maxLength={150} />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <TextInput value={form.phone} onChange={set('phone')} placeholder="+63 2 0000 0000" maxLength={30} />
        </Field>
        <Field label="Address" error={errors.address} span>
          <TextInput value={form.address} onChange={set('address')} placeholder="Street, building, barangay" maxLength={500} />
        </Field>
        <Field label="Morning start" required error={errors.morning_start_time} hint="First session start; used for late computation.">
          <input type="time" className="input" value={form.morning_start_time || ''} onChange={set('morning_start_time')} required />
        </Field>
        <Field label="Morning end" required error={errors.morning_end_time}>
          <input
            type="time"
            className="input"
            value={form.morning_end_time || ''}
            min={form.morning_start_time || undefined}
            onChange={set('morning_end_time')}
            required
          />
        </Field>
        <Field label="Afternoon start" required error={errors.afternoon_start_time}>
          <input
            type="time"
            className="input"
            value={form.afternoon_start_time || ''}
            min={form.morning_end_time || undefined}
            onChange={set('afternoon_start_time')}
            required
          />
        </Field>
        <Field label="Afternoon end" required error={errors.afternoon_end_time} hint="Second session end.">
          <input
            type="time"
            className="input"
            value={form.afternoon_end_time || ''}
            min={form.afternoon_start_time || undefined}
            onChange={set('afternoon_end_time')}
            required
          />
        </Field>
        <Field label="Status" span>
          <Toggle
            checked={form.is_active}
            onChange={(checked) => setForm((current) => ({ ...current, is_active: checked }))}
            label="Office is active"
            description="Inactive offices cannot accept new staff assignments or attendance."
          />
        </Field>
      </form>
    </Modal>
  );
}

export default function Offices() {
  const { user } = useAuth();
  const { reference } = useAppData();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const debouncedSearch = useDebounce(search);

  const url = `/offices${buildQuery({
    page,
    per_page: 15,
    search: debouncedSearch || undefined,
    department_id: departmentId || undefined,
    is_active: status === '' ? undefined : status === 'active' ? 1 : 0,
  })}`;
  const { data, meta, loading, error, refresh } = useApi(url);
  const offices = data || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, departmentId, status]);

  const remove = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const response = await api.delete(`/offices/${confirm.id}`);
      toast.success(response.message || 'Office deleted.');
      setConfirm(null);
      refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Organization"
        title="Offices"
        description="Manage physical offices, work schedules and staff assignments across your department."
        actions={
          <button type="button" className="btn btn--primary" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Icon name="plus" size={16} />
            Add office
          </button>
        }
        meta={
          <span className="scope-chip">
            <Icon name="briefcase" size={13} />
            {meta ? `${meta.total} office${meta.total === 1 ? '' : 's'}` : 'Loading offices…'}
          </span>
        }
      />

      <SectionCard title="Office directory" subtitle="Office schedules and workforce distribution" icon="briefcase" flush>
        <div className="filters-bar filters-bar--wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="Search office name, code or city…" />
          {user?.level === 'admin' && (
            <Field label="Department">
              <SelectInput value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} placeholder="All departments">
                {reference.departments.map((department) => (
                  <option value={department.id} key={department.id}>
                    {department.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
          )}
          <Field label="Status">
            <SelectInput value={status} onChange={(event) => setStatus(event.target.value)} placeholder="All statuses">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectInput>
          </Field>
          <button type="button" className="btn btn--outline btn--sm filters-bar__button" onClick={() => refresh()}>
            <Icon name="refresh" size={15} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>

        {loading && !data && <TableSkeleton rows={7} columns={6} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
        {!loading && !error && offices.length === 0 && (
          <EmptyState
            icon="briefcase"
            title="No offices found"
            description="Create an office to assign staff, schedules and authorized networks."
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Icon name="plus" size={15} /> Add office
              </button>
            }
          />
        )}

        {offices.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Office</th>
                    <th>Department</th>
                    <th>Location</th>
                    <th>Work schedule</th>
                    <th>Staff</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {offices.map((office) => (
                    <tr key={office.id}>
                      <td>
                        <div className="entity-cell">
                          <span className="entity-cell__icon entity-cell__icon--cyan">
                            <Icon name="briefcase" size={17} />
                          </span>
                          <div>
                            <strong className="cell-primary">{office.name}</strong>
                            <small className="cell-sub"><code>{office.code}</code></small>
                          </div>
                        </div>
                      </td>
                      <td>{office.department?.name || '—'}</td>
                      <td>
                        <strong className="cell-primary">{office.city || '—'}</strong>
                        <small className="cell-sub">
                          {office.address || 'No address'}
                        </small>
                      </td>
                      <td>
                        {office.morning_start_time || office.afternoon_start_time ? (
                          <div className="schedule-lines">
                            <span className="schedule-line">
                              <span className="schedule-line__label">AM</span>
                              {formatTimeRange(office.morning_start_time, office.morning_end_time)}
                            </span>
                            <span className="schedule-line">
                              <span className="schedule-line__label">PM</span>
                              {formatTimeRange(office.afternoon_start_time, office.afternoon_end_time)}
                            </span>
                          </div>
                        ) : (
                          <span className="cell-muted">Not configured</span>
                        )}
                      </td>
                      <td>
                        <span className="metric-pill">{office.staff_count ?? 0}</span>
                      </td>
                      <td>
                        <Badge status={office.is_active ? 'active' : 'inactive'} dot />
                      </td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="Edit office"
                            onClick={() => { setEditing(office); setFormOpen(true); }}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm icon-button--danger"
                            title="Delete office"
                            onClick={() => setConfirm(office)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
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

      <OfficeForm
        open={formOpen}
        office={editing}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSaved={() => refresh()}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        loading={busy}
        title={`Delete ${confirm?.name || 'office'}?`}
        message="Offices can only be deleted when no users are assigned. Reassign staff or deactivate the office instead."
        confirmLabel="Delete office"
      />
    </div>
  );
}
