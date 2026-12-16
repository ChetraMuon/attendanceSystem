import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import useApi from '../hooks/useApi';
import useDebounce from '../hooks/useDebounce';
import { buildQuery, navigate } from '../hooks/useHashRoute';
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
import StaffDetailModal from '../components/StaffDetailModal';
import TemporaryPasswordModal from '../components/TemporaryPasswordModal';
import StaffPositionsModal from '../components/StaffPositionsModal';
import { formatDate, formatDateTime } from '../utils/format';

export default function Staff() {
  const { user } = useAuth();
  const { reference } = useAppData();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [positionsOpen, setPositionsOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [tempPassword, setTempPassword] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const debouncedSearch = useDebounce(search);

  const url = `/staff${buildQuery({
    page,
    per_page: 15,
    search: debouncedSearch || undefined,
    office_id: officeId || undefined,
    department_id: departmentId || undefined,
    is_active: status === '' ? undefined : status === 'active' ? 1 : 0,
  })}`;

  const { data, meta, loading, error, refresh } = useApi(url);
  const staff = data || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, officeId, departmentId, status]);

  const openCreate = () => {
    navigate('/staff/add');
  };

  const openEdit = (member) => {
    setEditing(member);
    setDetailId(null);
    setFormOpen(true);
  };

  const toggleActive = async (member) => {
    setBusyId(member.id);
    try {
      const response = await api.post(`/staff/${member.id}/toggle-active`);
      toast.success(response.message || 'Account status updated.');
      refresh();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  };

  const resetPassword = async (member) => {
    setBusyId(member.id);
    try {
      const response = await api.post(`/staff/${member.id}/reset-password`);
      setTempPassword({ name: member.name, password: response.data.temporary_password });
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
      const response = await api.delete(`/staff/${confirm.id}`);
      toast.success(response.message || 'Staff member deleted.');
      setConfirm(null);
      refresh();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Organization"
        title="Staff directory"
        description="Manage staff accounts, office assignments, roles and employment details."
        actions={
          <>
            {user?.level === 'department' && (
              <button type="button" className="btn btn--outline" onClick={() => setPositionsOpen(true)}>
                <Icon name="briefcase" size={16} />
                Manage positions
              </button>
            )}
            <button type="button" className="btn btn--primary" onClick={openCreate}>
              <Icon name="user-plus" size={16} />
              Add staff
            </button>
          </>
        }
        meta={
          <span className="scope-chip">
            <Icon name="users" size={13} />
            {meta ? `${meta.total} staff account${meta.total === 1 ? '' : 's'}` : 'Loading staff…'}
          </span>
        }
      />

      <SectionCard title="Staff accounts" subtitle="Every staff member within your organizational scope" icon="users" flush>
        <div className="filters-bar filters-bar--wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or employee code…" />
          {(user?.level === 'admin' || user?.level === 'department') && (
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
          <Field label="Office">
            <SelectInput
              value={officeId}
              onChange={(event) => setOfficeId(event.target.value)}
              placeholder="All offices"
              disabled={user?.level === 'office'}
            >
              {reference.offices.map((office) => (
                <option value={office.id} key={office.id}>
                  {office.name}
                </option>
              ))}
            </SelectInput>
          </Field>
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

        {loading && !data && <TableSkeleton rows={8} columns={6} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}

        {!loading && !error && staff.length === 0 && (
          <EmptyState
            icon="users"
            title="No staff found"
            description="Adjust the filters, or create the first staff account for this scope."
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={openCreate}>
                <Icon name="user-plus" size={15} /> Add staff
              </button>
            }
          />
        )}

        {staff.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Staff member</th>
                    <th>Employee code</th>
                    <th>Position</th>
                    <th>Office</th>
                    <th>Roles</th>
                    <th>Status</th>
                    <th>Last login</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {staff.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <div className="table-person">
                          <Avatar name={member.name} src={member.avatar_url} size="sm" />
                          <div>
                            <button type="button" className="table-person__link" onClick={() => setDetailId(member.id)}>
                              {member.name}
                            </button>
                            <small>{member.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <code className="code-chip">{member.employee_code || '—'}</code>
                      </td>
                      <td>
                        <strong className="cell-primary">{member.staff_position?.title || '—'}</strong>
                      </td>
                      <td>
                        <strong className="cell-primary">{member.office?.name || '—'}</strong>
                        <small className="cell-sub">{member.department?.name || 'Unassigned'}</small>
                      </td>
                      <td>
                        <div className="chip-stack">
                          {(member.roles || []).slice(0, 2).map((role) => (
                            <Badge key={role.id} tone={role.level === 'staff' ? 'slate' : 'blue'}>
                              {role.name}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td>
                        <Badge status={member.is_active ? 'active' : 'inactive'} dot />
                      </td>
                      <td className="cell-muted">
                        {member.last_login_at ? formatDateTime(member.last_login_at, { year: undefined }) : 'Never'}
                        <small className="cell-sub">Joined {formatDate(member.created_at)}</small>
                      </td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="View profile"
                            onClick={() => setDetailId(member.id)}
                          >
                            <Icon name="eye" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="Edit account"
                            onClick={() => openEdit(member)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm"
                            title="Reset password"
                            disabled={busyId === member.id}
                            onClick={() => resetPassword(member)}
                          >
                            <Icon name="key" size={16} />
                          </button>
                          <button
                            type="button"
                            className={`icon-button icon-button--sm ${member.is_active ? 'icon-button--warning' : 'icon-button--success'}`.trim()}
                            title={member.is_active ? 'Deactivate account' : 'Activate account'}
                            disabled={busyId === member.id}
                            onClick={() => toggleActive(member)}
                          >
                            <Icon name={member.is_active ? 'user-x' : 'user-check'} size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--sm icon-button--danger"
                            title="Delete account"
                            onClick={() => setConfirm(member)}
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
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        level="staff"
        user={editing}
        onSaved={() => refresh()}
      />

      <StaffPositionsModal open={positionsOpen} onClose={() => setPositionsOpen(false)} />

      <StaffDetailModal
        staffId={detailId}
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        onEdit={openEdit}
      />

      <TemporaryPasswordModal data={tempPassword} onClose={() => setTempPassword(null)} />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        loading={busyId === confirm?.id}
        title={`Delete ${confirm?.name || 'staff member'}?`}
        message="This permanently deletes the staff account and signs out all active sessions. Attendance and request history are retained for audit."
        confirmLabel="Delete staff"
      />

      {user?.level !== 'office' && (
        <div className="page-footnote">
          <Icon name="info" size={14} />
          Staff accounts inherit permissions from their assigned roles. Direct permission grants are optional and audited.
        </div>
      )}
    </div>
  );
}
