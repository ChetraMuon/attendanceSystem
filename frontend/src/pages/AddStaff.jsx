import React, { useMemo, useState } from 'react';
import api, { getErrorMessage, getValidationErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import { navigate } from '../hooks/useHashRoute';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import Spinner from '../components/Spinner';
import Icon from '../components/Icon';
import { Field, SelectInput, TextArea, TextInput, Toggle } from '../components/FormField';

const EMPTY = {
  name: '',
  email: '',
  username: '',
  password: '',
  phone: '',
  job_title: '',
  employee_code: '',
  department_id: '',
  office_id: '',
  staff_position_id: '',
  role_ids: [],
  permissions: [],
  is_active: true,
  designation: '',
  join_date: '',
  date_of_birth: '',
  gender: '',
  address: '',
  city: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
};

export default function AddStaff() {
  const { user: actor } = useAuth();
  const { reference } = useAppData();
  const toast = useToast();
  const [form, setForm] = useState({
    ...EMPTY,
    department_id: actor?.department_id || '',
    office_id: actor?.office_id || '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [managePermissions, setManagePermissions] = useState(false);

  const lockDepartment = actor?.level === 'department';
  const lockOffice = actor?.level === 'office';

  const set = (key) => (event) => {
    const value = event?.target?.type === 'checkbox' ? event.target.checked : event?.target?.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const officesForDepartment = useMemo(() => {
    const selected = Number(form.department_id);
    if (!selected) return reference.offices;
    return reference.offices.filter((office) => Number(office.department_id) === selected);
  }, [reference.offices, form.department_id]);

  const resolvedDepartmentId =
    reference.offices.find((office) => String(office.id) === String(form.office_id))?.department_id ||
    form.department_id;

  const positionsForDepartment = useMemo(
    () => reference.staff_positions.filter((position) => String(position.department_id) === String(resolvedDepartmentId)),
    [reference.staff_positions, resolvedDepartmentId]
  );

  const availableRoles = useMemo(
    () =>
      (reference.roles || []).filter(
        (role) =>
          role.level === 'staff' &&
          (!role.department_id || String(role.department_id) === String(resolvedDepartmentId))
      ),
    [reference.roles, resolvedDepartmentId]
  );

  const permissionGroups = useMemo(() => {
    const grouped = {};
    (reference.permissions || []).forEach((permission) => {
      const group = permission.group || 'Other';
      grouped[group] = grouped[group] || [];
      grouped[group].push(permission);
    });
    return grouped;
  }, [reference.permissions]);

  const toggleRole = (roleId) => {
    setForm((current) => ({
      ...current,
      role_ids: current.role_ids.includes(roleId)
        ? current.role_ids.filter((id) => id !== roleId)
        : [...current.role_ids, roleId],
    }));
  };

  const togglePermission = (slug) => {
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(slug)
        ? current.permissions.filter((item) => item !== slug)
        : [...current.permissions, slug],
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      username: form.username.trim() || null,
      password: form.password,
      phone: form.phone.trim() || null,
      job_title: form.job_title.trim() || null,
      employee_code: form.employee_code.trim() || null,
      office_id: form.office_id ? Number(form.office_id) : null,
      staff_position_id: form.staff_position_id ? Number(form.staff_position_id) : null,
      is_active: Boolean(form.is_active),
      designation: form.designation.trim() || null,
      join_date: form.join_date || null,
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      address: form.address.trim() || null,
      city: form.city.trim() || null,
      emergency_contact_name: form.emergency_contact_name.trim() || null,
      emergency_contact_phone: form.emergency_contact_phone.trim() || null,
    };
    if (form.role_ids.length) payload.role_ids = form.role_ids.map(Number);
    if (managePermissions) payload.permissions = form.permissions;

    try {
      const response = await api.post('/staff', payload);
      toast.success(response.message || 'Staff account created successfully.');
      navigate('/staff');
    } catch (error) {
      setErrors(getValidationErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page staff-create-page">
      <PageHeader
        eyebrow="Organization"
        title="Add staff"
        description="Create a staff account and assign its organization access."
        actions={
          <button type="button" className="btn btn--outline" onClick={() => navigate('/staff')} disabled={saving}>
            <Icon name="arrow-left" size={16} />
            Back to staff
          </button>
        }
      />

      <form id="staff-create-form" className="staff-create-form" onSubmit={submit}>
        <SectionCard title="Account information" subtitle="Login and contact details" icon="user">
          <div className="staff-create-grid">
            <Field label="Full name" required error={errors.name}>
              <TextInput value={form.name} onChange={set('name')} placeholder="Juan Dela Cruz" maxLength={120} required autoComplete="off" />
            </Field>
            <Field label="Email address" required error={errors.email}>
              <TextInput type="email" value={form.email} onChange={set('email')} placeholder="name@company.com" maxLength={150} required autoComplete="off" />
            </Field>
            <Field label="Username" error={errors.username} hint="Optional alternative login.">
              <TextInput value={form.username} onChange={set('username')} placeholder="juan.delacruz" maxLength={60} autoComplete="off" />
            </Field>
            <Field label="Temporary password" required error={errors.password} hint="Minimum 8 characters.">
              <TextInput type="password" value={form.password} onChange={set('password')} placeholder="At least 8 characters" minLength={8} maxLength={100} required autoComplete="new-password" />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <TextInput value={form.phone} onChange={set('phone')} placeholder="+63 917 000 0000" maxLength={30} />
            </Field>
            <Field label="Job title" error={errors.job_title}>
              <TextInput value={form.job_title} onChange={set('job_title')} placeholder="e.g. Operations Supervisor" maxLength={100} />
            </Field>
            <Field label="Employee code" error={errors.employee_code} hint="Leave blank to auto-generate.">
              <TextInput value={form.employee_code} onChange={set('employee_code')} placeholder="STF-0001" maxLength={40} />
            </Field>
            <Field label="Designation" error={errors.designation}>
              <TextInput value={form.designation} onChange={set('designation')} maxLength={100} placeholder="e.g. Field Technician" />
            </Field>
          </div>
        </SectionCard>

        <SectionCard title="Organization" subtitle="Department, office and account status" icon="building">
          <div className="staff-create-grid">
            <Field label="Department" error={errors.department_id} hint={lockDepartment ? 'Fixed to your department.' : 'Filters the office list.'}>
              <SelectInput
                value={form.department_id}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  department_id: event.target.value,
                  office_id: '',
                  staff_position_id: '',
                }))}
                placeholder="All departments"
                disabled={lockDepartment}
              >
                {reference.departments.map((department) => (
                  <option value={department.id} key={department.id}>{department.name}</option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Office" required error={errors.office_id}>
              <SelectInput value={form.office_id} onChange={set('office_id')} placeholder="Select an office" disabled={lockOffice}>
                {officesForDepartment.map((office) => (
                  <option value={office.id} key={office.id}>{office.name}</option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Position" error={errors.staff_position_id} hint="Positions are created by your department manager.">
              <SelectInput value={form.staff_position_id} onChange={set('staff_position_id')} placeholder="Select a position">
                {positionsForDepartment.map((position) => (
                  <option value={position.id} key={position.id}>{position.title}</option>
                ))}
              </SelectInput>
            </Field>
            <div className="staff-create-grid__span">
              <Toggle
                checked={form.is_active}
                onChange={(checked) => setForm((current) => ({ ...current, is_active: checked }))}
                label="Account is active"
                description="Inactive accounts cannot sign in or access the API."
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Roles and permissions" subtitle="Assign the account access level" icon="shield">
          <div className="staff-create-grid">
            <div className="field staff-create-grid__span">
              <span className="field__label">Roles <span className="field__required">*</span></span>
              {availableRoles.length ? (
                <div className="role-options">
                  {availableRoles.map((role) => {
                    const checked = form.role_ids.includes(role.id);
                    return (
                      <label className={`role-option ${checked ? 'is-checked' : ''}`.trim()} key={role.id}>
                        <input type="checkbox" checked={checked} onChange={() => toggleRole(role.id)} />
                        <span className="role-option__check"><Icon name="check" size={12} strokeWidth={2.8} /></span>
                        <span className="role-option__copy">
                          <strong>{role.name}</strong>
                          <small>{role.permissions?.length || 0} permissions</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="field__hint">No roles are available for this level and scope.</p>
              )}
            </div>
            <div className="staff-create-grid__span">
              <Toggle
                checked={managePermissions}
                onChange={(checked) => {
                  setManagePermissions(checked);
                  if (!checked) setForm((current) => ({ ...current, permissions: [] }));
                }}
                label="Grant additional direct permissions"
                description="Use sparingly. Role permissions already apply to this account."
              />
            </div>
            {managePermissions && (
              <div className="permission-picker staff-create-grid__span">
                {Object.entries(permissionGroups).map(([group, permissions]) => (
                  <details className="permission-group" key={group}>
                    <summary>
                      <span>{group}</span>
                      <small>{permissions.filter((permission) => form.permissions.includes(permission.slug)).length}/{permissions.length}</small>
                    </summary>
                    <div className="permission-group__list">
                      {permissions.map((permission) => (
                        <label className="permission-option" key={permission.slug}>
                          <input type="checkbox" checked={form.permissions.includes(permission.slug)} onChange={() => togglePermission(permission.slug)} />
                          <span><strong>{permission.name}</strong><small>{permission.slug}</small></span>
                        </label>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Staff profile" subtitle="Optional personal and emergency details" icon="id-card">
          <div className="staff-create-grid">
            <Field label="Join date" error={errors.join_date}>
              <input type="date" className="input" value={form.join_date} onChange={set('join_date')} />
            </Field>
            <Field label="Date of birth" error={errors.date_of_birth}>
              <input type="date" className="input" value={form.date_of_birth} onChange={set('date_of_birth')} />
            </Field>
            <Field label="Gender" error={errors.gender}>
              <SelectInput value={form.gender} onChange={set('gender')} placeholder="Not specified">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </SelectInput>
            </Field>
            <Field label="City" error={errors.city}>
              <TextInput value={form.city} onChange={set('city')} maxLength={100} placeholder="City" />
            </Field>
            <Field label="Home address" error={errors.address} span>
              <TextArea value={form.address} onChange={set('address')} rows={3} maxLength={500} placeholder="Street, barangay, city" />
            </Field>
            <Field label="Emergency contact" error={errors.emergency_contact_name}>
              <TextInput value={form.emergency_contact_name} onChange={set('emergency_contact_name')} maxLength={120} placeholder="Contact person" />
            </Field>
            <Field label="Emergency phone" error={errors.emergency_contact_phone}>
              <TextInput value={form.emergency_contact_phone} onChange={set('emergency_contact_phone')} maxLength={30} placeholder="+63 917 000 0000" />
            </Field>
          </div>
        </SectionCard>

        <div className="staff-create-actions">
          <button type="button" className="btn btn--ghost" onClick={() => navigate('/staff')} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner size="sm" /> : <Icon name="save" size={16} />}
            {saving ? 'Creating…' : 'Create staff account'}
          </button>
        </div>
      </form>
    </div>
  );
}
