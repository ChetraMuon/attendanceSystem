import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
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
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import { ErrorBlock } from '../components/DataState';
import { TableSkeleton } from '../components/Spinner';
import { Field, SelectInput } from '../components/FormField';
import UserFormModal from '../components/UserFormModal';
import TemporaryPasswordModal from '../components/TemporaryPasswordModal';
import { formatDateTime, LEVEL_LABELS } from '../utils/format';

function OrganizationUsers({ level }) {
  const isDepartmentLevel = level === 'department';
  const base = isDepartmentLevel ? '/department-users' : '/office-users';
  const { user } = useAuth();
  const { reference } = useAppData();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [tempPassword, setTempPassword] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const debouncedSearch = useDebounce(search);

  const url = `${base}${buildQuery({
    page,
    per_page: 15,
    search: debouncedSearch || undefined,
    department_id: departmentId || undefined,
    office_id: officeId || undefined,
    is_active: status === '' ? undefined : status === 'active' ? 1 : 0,
  })}`;

  const { data, meta, loading, error, refresh } = useApi(url);
  const accounts = data || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, departmentId, officeId, status]);

  const toggleActive = async (account) => {
    setBusyId(account.id);
    try {
      const response = await api.post(`${base}/${account.id}/toggle-active`);
      toast.success(response.message || 'Account status updated.');
      refresh();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  };

  const resetPassword = async (account) => {
    setBusyId(account.id);
    try {
      const response = await api.post(`${base}/${account.id}/reset-password`);
      setTempPassword({ name: account.name, password: response.data.temporary_password });
      toast.success('Temporary password generated.');
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!confirm) return;
    setBusyId(confirm.id);
    try {
      const response = await api.delete(`${base}/${confirm.id}`);
      toast.success(response.message || 'Account deleted.');
      setConfirm(null);
      refresh();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  };

  const title = isDepartmentLevel ? 'Department users' : 'Office users';
  const description = isDepartmentLevel
    ? 'Manage department-level managers who oversee offices, staff and approvals inside one department.'
    : 'Manage office-level managers who run attendance, staff and approvals for a single office.';

  const officeOptions = !isDepartmentLevel
    ? reference.offices.filter((office) => !departmentId || String(office.department_id) === String(departmentId))
    : [];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Organization"
        title={title}
        description={description}
        actions={
          <button type="button" className="btn btn--primary" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Icon name="user-plus" size={16} />
            Add {isDepartmentLevel ? 'department user' : 'office user'}
          </button>
        }
        meta={
          <span className="scope-chip">
            <Icon name={isDepartmentLevel ? 'building' : 'id-card'} size={13} />
            {meta ? `${meta.total} account${meta.total === 1 ? '' : 's'}` : `Loading ${LEVEL_LABELS[level].toLowerCase()}s…`}
          </span>
        }
      />

      <SectionCard title={`${title} directory`} subtitle="Accounts, organization scope and role assignments" icon={isDepartmentLevel ? 'building' : 'id-card'} flush>
        <div className="filters-bar filters-bar--wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or username…" />
          {isDepartmentLevel ? (
            <Field label="Department">
              <SelectInput value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} placeholder="All departments">
                {reference.departments.map((department) => (
                  <option value={department.id} key={department.id}>
                    {department.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
          ) : (
            <>
              {user?.level === 'admin' && (
                <Field label="Department">
                  <SelectInput
                    value={departmentId}
                    onChange={(event) => {
                      setDepartmentId(event.target.value);
                      setOfficeId('');
                    }}
                    placeholder="All departments"
                  >
                    {reference.departments.map((department) => (
                      <option value={department.id} key={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              )}
              <Field label="Office">
                <SelectInput
                  value={officeId}
                  onChange={(event) => setOfficeId(event.target.value)}
                  placeholder="All offices"
                  disabled={user?.level === 'office'}
                >
                  {officeOptions.map((office) => (
                    <option value={office.id} key={office.id}>
                      {office.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            </>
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

        {loading && !data && <TableSkeleton rows={7} columns={5} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
        {!loading && !error && accounts.length === 0 && (
          <EmptyState
            icon={isDepartmentLevel ? 'building' : 'id-card'}
            title={`No ${isDepartmentLevel ? 'department' : 'office'} users found`}
            description="Adjust the filters, or create a new manager account for this level."
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Icon name="user-plus" size={15} /> Add account
              </button>
            }
          />
        )}

        {accounts.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>{isDepartmentLevel ? 'Department' : 'Office'}</th>
                    <th>Roles</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Last login</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => (
                    <tr key={account.id}>
                      <td>
                        <div className="table-person">
                          <Avatar name={account.name} src={account.avatar_url} size="sm" />
                          <div>
                            <strong>{account.name}</strong>
                            <small>{account.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong className="cell-primary">
                          {isDepartmentLevel ? account.department?.name || '—' : account.office?.name || '—'}
                        </strong>
                        <small className="cell-sub">
                          {isDepartmentLevel ? 'Department-level access' : account.department?.name || 'No department'}
                        </small>
                      </td>
                      <td>
                        <div className="chip-stack">
                          {(account.roles || []).map((role) => (
                            <Badge key={role.id} tone="blue">
                              {role.name}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="cell-muted">{account.phone || '—'}</td>
                      <td>
                        <Badge status={account.is_active ? 'active' : 'inactive'} dot />
                      </td>
                      <td className="cell-muted">
                        {account.last_login_at ? formatDateTime(account.last_login_at, { year: undefined }) : 'Never'}
                      </td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="Edit account"
                            onClick={() => { setEditing(account); setFormOpen(true); }}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="Reset password"
                            disabled={busyId === account.id}
                            onClick={() => resetPassword(account)}
                          >
                            <Icon name="key" size={16} />
                          </button>
                          <button
                            type="button"
                            className={`icon-button icon-button--sm ${account.is_active ? 'icon-button--warning' : 'icon-button--success'}`.trim()}
                            title={account.is_active ? 'Deactivate account' : 'Activate account'}
                            disabled={busyId === account.id}
                            onClick={() => toggleActive(account)}
                          >
                            <Icon name={account.is_active ? 'user-x' : 'user-check'} size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm icon-button--danger"
                            title="Delete account"
                            onClick={() => setConfirm(account)}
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

      <UserFormModal
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        level={level}
        user={editing}
        onSaved={() => refresh()}
      />

      <TemporaryPasswordModal data={tempPassword} onClose={() => setTempPassword(null)} />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        loading={busyId === confirm?.id}
        title={`Delete ${confirm?.name || 'account'}?`}
        message="This permanently deletes the account and signs out all active sessions. Historical records are retained for auditing."
        confirmLabel="Delete account"
      />
    </div>
  );
}

export function DepartmentUsers() {
  return <OrganizationUsers level="department" />;
}

export function OfficeUsers() {
  return <OrganizationUsers level="office" />;
}

export default OrganizationUsers;
