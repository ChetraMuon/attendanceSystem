import React, { useEffect, useState } from 'react';
import api, { getErrorMessage, getValidationErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import Spinner from '../components/Spinner';
import { Field, TextInput } from '../components/FormField';
import { formatDate, formatDateTime, LEVEL_LABELS } from '../utils/format';

const EMPTY_PROFILE = { name: '', email: '', username: '', phone: '', job_title: '' };
const EMPTY_PASSWORD = { current_password: '', password: '', password_confirmation: '' };

export default function Profile() {
  const { user, refreshUser, hasPermission } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [passwords, setPasswords] = useState(EMPTY_PASSWORD);
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfile({
      name: user.name || '',
      email: user.email || '',
      username: user.username || '',
      phone: user.phone || '',
      job_title: user.job_title || '',
    });
  }, [user]);

  const setProfileField = (key) => (event) => {
    setProfile((current) => ({ ...current, [key]: event.target.value }));
  };

  const setPasswordField = (key) => (event) => {
    setPasswords((current) => ({ ...current, [key]: event.target.value }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileErrors({});
    try {
      const response = await api.put('/profile', {
        name: profile.name.trim(),
        email: profile.email.trim(),
        username: profile.username.trim() || null,
        phone: profile.phone.trim() || null,
        job_title: profile.job_title.trim() || null,
      });
      await refreshUser();
      toast.success(response.message || 'Profile updated.');
    } catch (error) {
      setProfileErrors(getValidationErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (passwords.password.length < 8) nextErrors.password = 'Use at least 8 characters.';
    if (passwords.password !== passwords.password_confirmation) nextErrors.password_confirmation = 'Passwords do not match.';
    setPasswordErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSavingPassword(true);
    try {
      const response = await api.post('/change-password', passwords);
      toast.success(response.message || 'Password changed successfully.');
      setPasswords(EMPTY_PASSWORD);
    } catch (error) {
      setPasswordErrors(getValidationErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setSavingPassword(false);
    }
  };

  if (!user) return null;

  const permissions = user.permissions || [];
  const profileData = user.staff_profile || {};

  return (
    <div className="page">
      <PageHeader
        eyebrow="Account"
        title="My profile"
        description="Keep your contact details current and manage the password used to access AttendanceHub."
        meta={
          <span className="scope-chip">
            <Icon name="shield" size={13} />
            Signed in as {LEVEL_LABELS[user.level] || user.level}
          </span>
        }
      />

      <div className="profile-layout">
        <div className="profile-sidebar">
          <SectionCard className="profile-summary" bodyClassName="profile-summary__body">
            <Avatar name={user.name} size="xxl" className="profile-summary__avatar" />
            <h2>{user.name}</h2>
            <p>{user.job_title || profileData.designation || LEVEL_LABELS[user.level]}</p>
            <Badge status={user.level} />
            <ul className="profile-facts">
              <li>
                <Icon name="mail" size={15} />
                <span>{user.email}</span>
              </li>
              <li>
                <Icon name="id-card" size={15} />
                <span>{user.employee_code || 'No employee code'}</span>
              </li>
              <li>
                <Icon name="building" size={15} />
                <span>{user.department?.name || 'No department'}</span>
              </li>
              <li>
                <Icon name="briefcase" size={15} />
                <span>{user.office?.name || 'No office'}</span>
              </li>
              <li>
                <Icon name="clock" size={15} />
                <span>Last login {user.last_login_at ? formatDateTime(user.last_login_at) : 'never'}</span>
              </li>
              <li>
                <Icon name="calendar" size={15} />
                <span>Member since {formatDate(user.created_at)}</span>
              </li>
            </ul>
          </SectionCard>

          <SectionCard title="Assigned roles" icon="shield" bodyClassName="profile-roles">
            {(user.roles || []).length ? (
              user.roles.map((role) => (
                <div className="profile-role" key={role.id}>
                  <span className="profile-role__icon">
                    <Icon name="shield" size={15} />
                  </span>
                  <div>
                    <strong>{role.name}</strong>
                    <small>{role.description || `${role.permissions?.length || 0} permissions`}</small>
                  </div>
                </div>
              ))
            ) : (
              <p className="cell-muted">No roles assigned.</p>
            )}
          </SectionCard>
        </div>

        <div className="profile-content">
          <SectionCard
            title="Personal information"
            subtitle="This information appears on attendance reports and approval records."
            icon="user"
          >
            <form className="form-grid" onSubmit={saveProfile}>
              <Field label="Full name" required error={profileErrors.name}>
                <TextInput value={profile.name} onChange={setProfileField('name')} maxLength={120} required />
              </Field>
              <Field label="Email address" required error={profileErrors.email}>
                <TextInput type="email" value={profile.email} onChange={setProfileField('email')} maxLength={150} required />
              </Field>
              <Field label="Username" error={profileErrors.username} hint="Used as an alternative sign-in identifier.">
                <TextInput value={profile.username} onChange={setProfileField('username')} maxLength={60} />
              </Field>
              <Field label="Phone" error={profileErrors.phone}>
                <TextInput value={profile.phone} onChange={setProfileField('phone')} maxLength={30} placeholder="+63 917 000 0000" />
              </Field>
              <Field label="Job title" error={profileErrors.job_title} span>
                <TextInput value={profile.job_title} onChange={setProfileField('job_title')} maxLength={100} placeholder="e.g. Office Manager" />
              </Field>
              <div className="form-actions field--span">
                <button type="submit" className="btn btn--primary" disabled={savingProfile}>
                  {savingProfile ? <Spinner size="sm" /> : <Icon name="save" size={16} />}
                  {savingProfile ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            title="Password & security"
            subtitle="Changing your password signs out every other active session."
            icon="lock"
          >
            <form className="form-grid" onSubmit={changePassword}>
              <Field label="Current password" required error={passwordErrors.current_password} span>
                <TextInput
                  type={showPasswords ? 'text' : 'password'}
                  value={passwords.current_password}
                  onChange={setPasswordField('current_password')}
                  autoComplete="current-password"
                  required
                />
              </Field>
              <Field
                label="New password"
                required
                error={passwordErrors.password}
                hint="Use at least 8 characters. Mix letters, numbers and symbols."
              >
                <TextInput
                  type={showPasswords ? 'text' : 'password'}
                  value={passwords.password}
                  onChange={setPasswordField('password')}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </Field>
              <Field label="Confirm new password" required error={passwordErrors.password_confirmation}>
                <TextInput
                  type={showPasswords ? 'text' : 'password'}
                  value={passwords.password_confirmation}
                  onChange={setPasswordField('password_confirmation')}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </Field>
              <div className="form-actions field--span">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setShowPasswords((current) => !current)}
                >
                  <Icon name={showPasswords ? 'eye-off' : 'eye'} size={16} />
                  {showPasswords ? 'Hide passwords' : 'Show passwords'}
                </button>
                <button type="submit" className="btn btn--primary" disabled={savingPassword}>
                  {savingPassword ? <Spinner size="sm" /> : <Icon name="lock" size={16} />}
                  {savingPassword ? 'Updating…' : 'Update password'}
                </button>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            title="Effective permissions"
            subtitle={`${permissions.length} permission${permissions.length === 1 ? '' : 's'} granted through your level, roles and direct grants.`}
            icon="key"
          >
            {permissions.length ? (
              <div className="permission-cloud">
                {permissions.map((permission) => (
                  <span className="permission-chip" key={permission}>
                    <Icon name={hasPermission(permission) ? 'check' : 'x'} size={12} />
                    {permission}
                  </span>
                ))}
              </div>
            ) : (
              <p className="cell-muted">No permissions are assigned to this account.</p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
