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
import { Field, SelectInput, TextArea, TextInput } from '../components/FormField';
import { LEVEL_LABELS } from '../utils/format';

const EMPTY = {
  name: '',
  slug: '',
  level: 'staff',
  department_id: '',
  description: '',
  permissions: [],
};

function RoleForm({ open, onClose, role, onSaved }) {
  const { user } = useAuth();
  const { reference } = useAppData();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      role
        ? {
            name: role.name || '',
            slug: role.slug || '',
            level: role.level || 'staff',
            department_id: role.department_id || '',
            description: role.description || '',
            permissions: (role.permissions || []).map((permission) => permission.slug),
          }
        : {
            ...EMPTY,
            level: user?.level === 'office' ? 'staff' : user?.level === 'department' ? 'office' : 'staff',
            department_id: user?.level === 'admin' ? '' : user?.department_id || '',
          }
    );
    setErrors({});
  }, [open, role, user?.level, user?.department_id]);

  const levelOptions = useMemo(() => {
    if (user?.level === 'admin') return ['admin', 'department', 'office', 'staff'];
    if (user?.level === 'department') return ['office', 'staff'];
    if (user?.level === 'office') return ['staff'];
    return [];
  }, [user?.level]);

  const permissionGroups = useMemo(() => {
    const grouped = {};
    (reference.permissions || []).forEach((permission) => {
      const group = permission.group || 'Other';
      grouped[group] = grouped[group] || [];
      grouped[group].push(permission);
    });
    return grouped;
  }, [reference.permissions]);

  const set = (key) => (event) => {
    const value = event?.target?.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const togglePermission = (slug) => {
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(slug)
        ? current.permissions.filter((item) => item !== slug)
        : [...current.permissions, slug],
    }));
  };

  const toggleGroup = (groupPermissions) => {
    const slugs = groupPermissions.map((permission) => permission.slug);
    const allSelected = slugs.every((slug) => form.permissions.includes(slug));
    setForm((current) => ({
      ...current,
      permissions: allSelected
        ? current.permissions.filter((slug) => !slugs.includes(slug))
        : [...new Set([...current.permissions, ...slugs])],
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || null,
      level: form.level,
      department_id: form.department_id ? Number(form.department_id) : null,
      description: form.description.trim() || null,
      permissions: form.permissions,
    };

    try {
      const response = role
        ? await api.put(`/roles/${role.id}`, payload)
        : await api.post('/roles', payload);
      toast.success(response.message || 'Role saved.');
      onSaved?.(response.data);
      onClose();
    } catch (error) {
      setErrors(getValidationErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const locked = role?.is_system;

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Access control"
      title={role ? `Edit ${role.name}` : 'Create a role'}
      subtitle="Roles bundle permissions and can be scoped to a department."
      icon="shield"
      size="lg"
      className="role-form-modal"
      dismissible={!saving}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="role-form" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner size="sm" /> : <Icon name="save" size={16} />}
            {saving ? 'Saving…' : 'Save role'}
          </button>
        </>
      }
    >
      <form id="role-form" className="form-grid" onSubmit={submit}>
        <Field label="Role name" required error={errors.name}>
          <TextInput value={form.name} onChange={set('name')} placeholder="e.g. Operations Supervisor" maxLength={100} required />
        </Field>
        <Field label="Slug" error={errors.slug} hint="Optional. Generated from the name when blank.">
          <TextInput value={form.slug} onChange={set('slug')} placeholder="operations_supervisor" maxLength={80} disabled={locked} />
        </Field>
        <Field label="Access level" required error={errors.level}>
          <SelectInput value={form.level} onChange={set('level')} disabled={locked}>
            {levelOptions.map((level) => (
              <option value={level} key={level}>
                {LEVEL_LABELS[level]}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field
          label="Department scope"
          error={errors.department_id}
          hint={user?.level === 'admin' ? 'Leave blank for a global role.' : 'Roles you create are scoped to your department.'}
        >
          <SelectInput
            value={form.department_id}
            onChange={set('department_id')}
            placeholder="Global role"
            disabled={user?.level !== 'admin' || locked}
          >
            {(reference.departments || []).map((department) => (
              <option value={department.id} key={department.id}>
                {department.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Description" error={errors.description} span>
          <TextArea value={form.description} onChange={set('description')} rows={2} placeholder="Explain what this role is responsible for…" maxLength={500} />
        </Field>

        <div className="field field--span">
          <div className="permission-picker__header">
            <span className="field__label">Permissions</span>
            <span className="permission-count">
              {form.permissions.length} selected
            </span>
          </div>
          <div className="permission-picker">
            {Object.entries(permissionGroups).map(([group, permissions]) => {
              const selected = permissions.filter((permission) => form.permissions.includes(permission.slug)).length;
              const allSelected = selected === permissions.length;
              return (
                <details className="permission-group" key={group} open={selected > 0}>
                  <summary>
                    <span>{group}</span>
                    <span className="permission-group__meta">
                      <small>{selected}/{permissions.length}</small>
                      <button
                        type="button"
                        className="text-link text-link--sm"
                        onClick={(event) => {
                          event.preventDefault();
                          toggleGroup(permissions);
                        }}
                      >
                        {allSelected ? 'Clear' : 'Select all'}
                      </button>
                    </span>
                  </summary>
                  <div className="permission-group__list">
                    {permissions.map((permission) => (
                      <label className="permission-option" key={permission.slug}>
                        <input
                          type="checkbox"
                          checked={form.permissions.includes(permission.slug)}
                          onChange={() => togglePermission(permission.slug)}
                        />
                        <span>
                          <strong>{permission.name}</strong>
                          <small>{permission.slug}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </details>
              );
            })}
          </div>
          {errors.permissions && (
            <p className="field__error">
              <Icon name="alert-circle" size={13} />
              {errors.permissions}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default function Roles() {
  const { user } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const debouncedSearch = useDebounce(search);

  const url = `/roles${buildQuery({
    page,
    per_page: 20,
    search: debouncedSearch || undefined,
    level: level || undefined,
  })}`;
  const { data, meta, loading, error, refresh } = useApi(url);
  const roles = data || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, level]);

  const remove = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const response = await api.delete(`/roles/${confirm.id}`);
      toast.success(response.message || 'Role deleted.');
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
        title="Roles & permissions"
        description="Define fine-grained access bundles and assign them to accounts at every level."
        actions={
          <button type="button" className="btn btn--primary" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Icon name="plus" size={16} />
            Create role
          </button>
        }
        meta={
          <span className="scope-chip">
            <Icon name="shield" size={13} />
            {meta ? `${meta.total} role${meta.total === 1 ? '' : 's'}` : 'Loading roles…'}
          </span>
        }
      />

      <SectionCard title="Role catalog" subtitle="System roles are locked; custom roles can be tailored to your organization" icon="shield" flush>
        <div className="filters-bar filters-bar--wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="Search role name or description…" />
          <Field label="Access level">
            <SelectInput value={level} onChange={(event) => setLevel(event.target.value)} placeholder="All levels">
              {(user?.level === 'admin' ? ['admin', 'department', 'office', 'staff'] : user?.level === 'department' ? ['office', 'staff'] : ['staff']).map((item) => (
                <option value={item} key={item}>
                  {LEVEL_LABELS[item]}
                </option>
              ))}
            </SelectInput>
          </Field>
          <button type="button" className="btn btn--outline btn--sm filters-bar__button" onClick={() => refresh()}>
            <Icon name="refresh" size={15} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>

        {loading && !data && <TableSkeleton rows={6} columns={5} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
        {!loading && !error && roles.length === 0 && (
          <EmptyState
            icon="shield"
            title="No roles found"
            description="Create a custom role to grant a tailored permission bundle."
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Icon name="plus" size={15} /> Create role
              </button>
            }
          />
        )}

        {roles.length > 0 && (
          <>
            <div className="role-grid">
              {roles.map((role) => (
                <article className="role-card" key={role.id}>
                  <header className="role-card__header">
                    <span className={`role-card__icon role-card__icon--${role.level}`}>
                      <Icon name={role.level === 'admin' ? 'shield' : role.level === 'department' ? 'building' : role.level === 'office' ? 'briefcase' : 'user'} size={19} />
                    </span>
                    <div>
                      <h3>{role.name}</h3>
                      <p>
                        {LEVEL_LABELS[role.level]}
                        {role.department?.name ? ` · ${role.department.name}` : ' · Global'}
                      </p>
                    </div>
                    {role.is_system && <Badge tone="violet">System</Badge>}
                  </header>

                  <p className="role-card__description">{role.description || 'No description provided for this role.'}</p>

                  <div className="role-card__stats">
                    <span>
                      <strong>{role.permissions?.length ?? role.permission_slugs?.length ?? 0}</strong>
                      permissions
                    </span>
                    <span>
                      <strong>{role.users_count ?? 0}</strong>
                      users
                    </span>
                    <code>{role.slug}</code>
                  </div>

                  <div className="role-card__permissions">
                    {(role.permissions || []).slice(0, 6).map((permission) => (
                      <span className="role-permission" key={permission.id || permission.slug}>
                        {permission.name}
                      </span>
                    ))}
                    {(role.permissions?.length || 0) > 6 && (
                      <span className="role-permission role-permission--more">+{role.permissions.length - 6} more</span>
                    )}
                    {!role.permissions?.length && <span className="cell-muted">No permissions assigned</span>}
                  </div>

                  <footer className="role-card__footer">
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={() => { setEditing(role); setFormOpen(true); }}
                    >
                      <Icon name="edit" size={15} />
                      Edit role
                    </button>
                    {!role.is_system && (
                      <button
                        type="button"
                        className="icon-button icon-button--sm icon-button--danger"
                        title="Delete role"
                        onClick={() => setConfirm(role)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    )}
                  </footer>
                </article>
              ))}
            </div>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </SectionCard>

      <RoleForm
        open={formOpen}
        role={editing}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSaved={() => refresh()}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        loading={busy}
        title={`Delete ${confirm?.name || 'role'}?`}
        message="Roles assigned to users cannot be deleted. Reassign those users to another role first."
        confirmLabel="Delete role"
      />
    </div>
  );
}
