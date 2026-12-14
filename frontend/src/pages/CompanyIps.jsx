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
import { Field, SelectInput, TextArea, TextInput, Toggle } from '../components/FormField';
import { formatDate } from '../utils/format';

const EMPTY = {
  label: '',
  ip_address: '',
  department_id: '',
  office_id: '',
  is_active: true,
  notes: '',
};

function CompanyIpForm({ open, onClose, ip, onSaved }) {
  const { user } = useAuth();
  const { reference } = useAppData();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      ip
        ? {
            label: ip.label || '',
            ip_address: ip.ip_address || '',
            department_id: ip.department_id || '',
            office_id: ip.office_id || '',
            is_active: ip.is_active !== false,
            notes: ip.notes || '',
          }
        : { ...EMPTY, department_id: user?.department_id || '', office_id: user?.office_id || '' }
    );
    setErrors({});
  }, [open, ip, user?.department_id, user?.office_id]);

  const set = (key) => (event) => {
    const value = event?.target?.type === 'checkbox' ? event.target.checked : event?.target?.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const officeOptions = useMemo(
    () => reference.offices.filter((office) => !form.department_id || String(office.department_id) === String(form.department_id)),
    [reference.offices, form.department_id]
  );

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});

    const payload = {
      label: form.label.trim(),
      ip_address: form.ip_address.trim(),
      department_id: form.department_id ? Number(form.department_id) : null,
      office_id: form.office_id ? Number(form.office_id) : null,
      is_active: Boolean(form.is_active),
      notes: form.notes.trim() || null,
    };

    try {
      const response = ip ? await api.put(`/company-ips/${ip.id}`, payload) : await api.post('/company-ips', payload);
      toast.success(response.message || 'Network rule saved.');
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
      eyebrow="Network security"
      title={ip ? `Edit ${ip.label}` : 'Authorize a network'}
      subtitle="Only requests originating from an active rule can record attendance."
      icon="globe"
      size="md"
      dismissible={!saving}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="company-ip-form" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner size="sm" /> : <Icon name="save" size={16} />}
            {saving ? 'Saving…' : 'Save network rule'}
          </button>
        </>
      }
    >
      <form id="company-ip-form" className="form-grid" onSubmit={submit}>
        <Field label="Rule label" required error={errors.label} span>
          <TextInput
            value={form.label}
            onChange={set('label')}
            placeholder="e.g. Makati HQ primary fiber"
            maxLength={120}
            required
          />
        </Field>
        <Field
          label="IP address or CIDR range"
          required
          error={errors.ip_address}
          hint="Examples: 203.177.1.10, 203.177.1.0/24, 2001:db8::/32"
          span
        >
          <TextInput
            value={form.ip_address}
            onChange={set('ip_address')}
            placeholder="203.177.1.0/24"
            maxLength={64}
            required
            className="mono-input"
          />
        </Field>
        <Field label="Department" error={errors.department_id} hint="Leave both scopes blank for a company-wide rule.">
          <SelectInput
            value={form.department_id}
            onChange={(event) => {
              setForm((current) => ({ ...current, department_id: event.target.value, office_id: '' }));
            }}
            placeholder="Company-wide"
            disabled={user?.level === 'department' || user?.level === 'office'}
          >
            {reference.departments.map((department) => (
              <option value={department.id} key={department.id}>
                {department.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Office" error={errors.office_id}>
          <SelectInput
            value={form.office_id}
            onChange={set('office_id')}
            placeholder="All offices in scope"
            disabled={user?.level === 'office'}
          >
            {officeOptions.map((office) => (
              <option value={office.id} key={office.id}>
                {office.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Notes" error={errors.notes} span>
          <TextArea
            value={form.notes}
            onChange={set('notes')}
            rows={2}
            placeholder="ISP, circuit ID or any other identifying detail…"
            maxLength={1000}
          />
        </Field>
        <Field label="Status" span>
          <Toggle
            checked={form.is_active}
            onChange={(checked) => setForm((current) => ({ ...current, is_active: checked }))}
            label="Rule is active"
            description="Inactive rules are ignored during attendance validation."
          />
        </Field>
      </form>
    </Modal>
  );
}

export default function CompanyIps() {
  const { reference } = useAppData();
  const { user } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const debouncedSearch = useDebounce(search);

  const url = `/company-ips${buildQuery({
    page,
    per_page: 20,
    search: debouncedSearch || undefined,
    office_id: officeId || undefined,
    is_active: status === '' ? undefined : status === 'active' ? 1 : 0,
  })}`;
  const { data, meta, loading, error, refresh } = useApi(url);
  const rules = data || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, officeId, status]);

  const remove = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const response = await api.delete(`/company-ips/${confirm.id}`);
      toast.success(response.message || 'Network rule removed.');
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
        eyebrow="Administration"
        title="Company IP addresses"
        description="Control which networks can record attendance. Rules can be company-wide or scoped to a department or office."
        actions={
          <button type="button" className="btn btn--primary" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Icon name="plus" size={16} />
            Add network rule
          </button>
        }
        meta={
          <span className={`scope-chip scope-chip--${reference.ip_authorized ? 'ok' : 'warn'}`}>
            <Icon name={reference.ip_authorized ? 'wifi' : 'shield'} size={13} />
            Your IP: {reference.client_ip || 'unknown'} · {reference.ip_authorized ? 'Authorized' : 'Not authorized'}
          </span>
        }
      />

      <div className={`network-banner ${reference.ip_authorized ? 'is-authorized' : 'is-restricted'}`}>
        <span className="network-banner__icon">
          <Icon name={reference.ip_authorized ? 'wifi' : 'shield'} size={22} />
        </span>
        <div>
          <strong>
            {reference.ip_authorized ? 'This device is on an authorized company network' : 'This device is not on an authorized company network'}
          </strong>
          <p>
            {reference.ip_authorized
              ? `Matched rule: ${reference.ip_rule || 'Company network'}. Staff on this network can check in and out.`
              : 'Attendance check-in and check-out are blocked from this connection. Connect through a company-managed network.'}
          </p>
        </div>
        <code>{reference.client_ip || 'Unknown IP'}</code>
      </div>

      <SectionCard title="Authorized networks" subtitle="Server-side validation uses the requesting IP; browser headers are never trusted" icon="globe" flush>
        <div className="filters-bar filters-bar--wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="Search label or IP address…" />
          {user?.level === 'admin' && (
            <Field label="Office">
              <SelectInput value={officeId} onChange={(event) => setOfficeId(event.target.value)} placeholder="All offices">
                {reference.offices.map((office) => (
                  <option value={office.id} key={office.id}>
                    {office.name}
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

        {loading && !data && <TableSkeleton rows={6} columns={5} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
        {!loading && !error && rules.length === 0 && (
          <EmptyState
            icon="globe"
            title="No network rules"
            description="Add the office IP addresses or CIDR ranges that staff use to access the internet."
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Icon name="plus" size={15} /> Add network rule
              </button>
            }
          />
        )}

        {rules.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rule</th>
                    <th>Network</th>
                    <th>Scope</th>
                    <th>Notes</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id}>
                      <td>
                        <div className="entity-cell">
                          <span className="entity-cell__icon entity-cell__icon--violet">
                            <Icon name="wifi" size={17} />
                          </span>
                          <div>
                            <strong className="cell-primary">{rule.label}</strong>
                            <small className="cell-sub">
                              {rule.office?.name || rule.department?.name || 'Company-wide'}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <code className="code-chip code-chip--lg">{rule.ip_address}</code>
                      </td>
                      <td>
                        <strong className="cell-primary">{rule.office?.name || rule.department?.name || 'All networks'}</strong>
                        <small className="cell-sub">
                          {rule.office ? 'Office rule' : rule.department ? 'Department rule' : 'Global rule'}
                        </small>
                      </td>
                      <td className="cell-reason">{rule.notes || '—'}</td>
                      <td>
                        <Badge status={rule.is_active ? 'active' : 'inactive'} dot />
                      </td>
                      <td className="cell-muted">{formatDate(rule.created_at)}</td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="Copy network address"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(rule.ip_address);
                                toast.success('Network address copied.');
                              } catch {
                                toast.warning('Copy failed. Select the address manually.');
                              }
                            }}
                          >
                            <Icon name="clipboard" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="Edit network rule"
                            onClick={() => { setEditing(rule); setFormOpen(true); }}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm icon-button--danger"
                            title="Delete network rule"
                            onClick={() => setConfirm(rule)}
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

      <CompanyIpForm
        open={formOpen}
        ip={editing}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSaved={() => refresh()}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        loading={busy}
        title={`Remove ${confirm?.label || 'network rule'}?`}
        message="Staff connecting from this network will no longer be able to record attendance. This action is logged."
        confirmLabel="Remove rule"
      />
    </div>
  );
}
