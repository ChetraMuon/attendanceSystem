import React, { useEffect, useState } from 'react';
import api, { getErrorMessage, getValidationErrors } from '../api/client';
import useApi from '../hooks/useApi';
import useDebounce from '../hooks/useDebounce';
import { buildQuery } from '../hooks/useHashRoute';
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
import { Field, SelectInput, TextArea, TextInput, Toggle } from '../components/FormField';

const EMPTY = {
  name: '',
  code: '',
  description: '',
  email: '',
  phone: '',
  address: '',
  is_active: true,
};

function DepartmentForm({ open, onClose, department, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(department ? { ...EMPTY, ...department } : EMPTY);
    setErrors({});
  }, [open, department]);

  const set = (key) => (event) => {
    const value = event?.target?.type === 'checkbox' ? event.target.checked : event?.target?.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});

    const payload = {
      name: form.name.trim(),
      code: form.code.trim(),
      description: form.description?.trim() || null,
      email: form.email?.trim() || null,
      phone: form.phone?.trim() || null,
      address: form.address?.trim() || null,
      is_active: Boolean(form.is_active),
    };

    try {
      const response = department
        ? await api.put(`/departments/${department.id}`, payload)
        : await api.post('/departments', payload);
      toast.success(response.message || 'Department saved.');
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
      title={department ? `Edit ${department.name}` : 'Add department'}
      subtitle="Departments group offices and staff under a common scope."
      icon="building"
      size="md"
      dismissible={!saving}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="department-form" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner size="sm" /> : <Icon name="save" size={16} />}
            {saving ? 'Saving…' : 'Save department'}
          </button>
        </>
      }
    >
      <form id="department-form" className="form-grid" onSubmit={submit}>
        <Field label="Department name" required error={errors.name}>
          <TextInput value={form.name} onChange={set('name')} placeholder="e.g. Operations" maxLength={120} required />
        </Field>
        <Field label="Code" required error={errors.code} hint="Short unique code, e.g. OPS.">
          <TextInput value={form.code} onChange={set('code')} placeholder="OPS" maxLength={40} required />
        </Field>
        <Field label="Email" error={errors.email}>
          <TextInput type="email" value={form.email} onChange={set('email')} placeholder="ops@company.com" maxLength={150} />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <TextInput value={form.phone} onChange={set('phone')} placeholder="+63 2 0000 0000" maxLength={30} />
        </Field>
        <Field label="Address" error={errors.address} span>
          <TextArea value={form.address} onChange={set('address')} rows={2} placeholder="Department office address" maxLength={500} />
        </Field>
        <Field label="Description" error={errors.description} span>
          <TextArea value={form.description} onChange={set('description')} rows={3} placeholder="What this department is responsible for…" maxLength={1000} />
        </Field>
        <Field label="Status" span>
          <Toggle
            checked={form.is_active}
            onChange={(checked) => setForm((current) => ({ ...current, is_active: checked }))}
            label="Department is active"
            description="Inactive departments are hidden from new office assignments."
          />
        </Field>
      </form>
    </Modal>
  );
}

export default function Departments() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const debouncedSearch = useDebounce(search);

  const url = `/departments${buildQuery({
    page,
    per_page: 15,
    search: debouncedSearch || undefined,
    is_active: status === '' ? undefined : status === 'active' ? 1 : 0,
  })}`;
  const { data, meta, loading, error, refresh } = useApi(url);
  const departments = data || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status]);

  const remove = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const response = await api.delete(`/departments/${confirm.id}`);
      toast.success(response.message || 'Department deleted.');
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
        title="Departments"
        description="Structure the company into departments, then assign offices and staff beneath each one."
        actions={
          <button type="button" className="btn btn--primary" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Icon name="plus" size={16} />
            Add department
          </button>
        }
        meta={
          <span className="scope-chip">
            <Icon name="building" size={13} />
            {meta ? `${meta.total} department${meta.total === 1 ? '' : 's'}` : 'Loading departments…'}
          </span>
        }
      />

      <SectionCard title="Department directory" subtitle="Every department under company administration" icon="building" flush>
        <div className="filters-bar filters-bar--wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="Search department name or code…" />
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

        {loading && !data && <TableSkeleton rows={7} columns={5} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
        {!loading && !error && departments.length === 0 && (
          <EmptyState
            icon="building"
            title="No departments found"
            description="Create your first department to begin structuring the organization."
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Icon name="plus" size={15} /> Add department
              </button>
            }
          />
        )}

        {departments.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Contact</th>
                    <th>Offices</th>
                    <th>Staff</th>
                    <th>Users</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {departments.map((department) => (
                    <tr key={department.id}>
                      <td>
                        <div className="entity-cell">
                          <span className="entity-cell__icon entity-cell__icon--blue">
                            <Icon name="building" size={17} />
                          </span>
                          <div>
                            <strong className="cell-primary">{department.name}</strong>
                            <small className="cell-sub">
                              <code>{department.code}</code>
                              {department.description ? ` · ${department.description.slice(0, 60)}${department.description.length > 60 ? '…' : ''}` : ''}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {department.email ? <strong className="cell-primary">{department.email}</strong> : <span className="cell-muted">No email</span>}
                        <small className="cell-sub">{department.phone || 'No phone'}</small>
                      </td>
                      <td>
                        <span className="metric-pill">{department.offices_count ?? 0}</span>
                      </td>
                      <td>
                        <span className="metric-pill">{department.staff_count ?? 0}</span>
                      </td>
                      <td>
                        <span className="metric-pill">{department.users_count ?? 0}</span>
                      </td>
                      <td>
                        <Badge status={department.is_active ? 'active' : 'inactive'} dot />
                      </td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="Edit department"
                            onClick={() => { setEditing(department); setFormOpen(true); }}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm icon-button--danger"
                            title="Delete department"
                            onClick={() => setConfirm(department)}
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

      <DepartmentForm
        open={formOpen}
        department={editing}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSaved={() => refresh()}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        loading={busy}
        title={`Delete ${confirm?.name || 'department'}?`}
        message="Departments can only be deleted when they have no offices or users. Consider deactivating the department instead."
        confirmLabel="Delete department"
      />
    </div>
  );
}
