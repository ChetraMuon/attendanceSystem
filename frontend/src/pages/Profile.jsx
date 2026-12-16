import React, { useEffect, useRef, useState } from 'react';
import api, { getErrorMessage, getValidationErrors } from '../api/client';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import Spinner from '../components/Spinner';
import { Field, TextInput } from '../components/FormField';
import { formatDate, formatDateTime, formatTime, LEVEL_LABELS, minutesToHours } from '../utils/format';

const EMPTY_PROFILE = { name: '', email: '', username: '', phone: '', job_title: '' };
const EMPTY_PASSWORD = { current_password: '', password: '', password_confirmation: '' };

export default function Profile() {
  const { user, refreshUser, hasPermission } = useAuth();
  const toast = useToast();
  const { data: personalResponse } = useApi('/me');
  const personalData = personalResponse?.personal_data;
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [passwords, setPasswords] = useState(EMPTY_PASSWORD);
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const avatarInputRef = useRef(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarError, setAvatarError] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  useEffect(
    () => () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    },
    [avatarPreview]
  );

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

  const handleAvatarFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAvatarError('');

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAvatarError('Choose a JPG, PNG or WebP image.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('The photo must be 2 MB or smaller.');
      return;
    }

    setAvatarPreview(URL.createObjectURL(file));
    setUploadingAvatar(true);

    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const response = await api.post('/profile/avatar', formData);
      await refreshUser();
      toast.success(response.message || 'Profile photo updated.');
    } catch (error) {
      setAvatarError(getValidationErrors(error).avatar || getErrorMessage(error));
      toast.error(getErrorMessage(error));
    } finally {
      setUploadingAvatar(false);
      setAvatarPreview(null);
    }
  };

  const removeAvatar = async () => {
    setAvatarError('');
    setRemovingAvatar(true);
    try {
      const response = await api.delete('/profile/avatar');
      await refreshUser();
      toast.success(response.message || 'Profile photo removed.');
    } catch (error) {
      setAvatarError(getErrorMessage(error));
      toast.error(getErrorMessage(error));
    } finally {
      setRemovingAvatar(false);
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
            <div className="profile-avatar-editor">
              <Avatar
                name={user.name}
                src={avatarPreview || user.avatar_url}
                size="xxl"
                className="profile-summary__avatar"
              />
              <button
                type="button"
                className="profile-avatar-editor__upload"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                aria-label="Change profile photo"
                title="Change profile photo"
              >
                {uploadingAvatar ? <Spinner size="sm" /> : <Icon name="camera" size={15} />}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarFile}
                hidden
              />
            </div>
            <h2>{user.name}</h2>
            <p>{user.job_title || profileData.designation || LEVEL_LABELS[user.level]}</p>
            <Badge status={user.level} />
            <div className="profile-photo-actions">
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
              >
                {uploadingAvatar ? <Spinner size="sm" /> : <Icon name="camera" size={15} />}
                {uploadingAvatar ? 'Uploading…' : user.avatar_url ? 'Change photo' : 'Upload photo'}
              </button>
              {user.avatar_url && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={removeAvatar}
                  disabled={removingAvatar || uploadingAvatar}
                >
                  {removingAvatar ? <Spinner size="sm" /> : <Icon name="trash" size={15} />}
                  Remove
                </button>
              )}
            </div>
            {avatarError && (
              <p className="field__error profile-photo-error">
                <Icon name="alert-circle" size={13} />
                {avatarError}
              </p>
            )}
            <p className="profile-photo-hint">JPG, PNG or WebP · square images work best · max 2 MB</p>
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
          {personalData && (
            <SectionCard
              title="My personal data"
              subtitle="Only your own attendance and request records are shown."
              icon="activity"
            >
              <div className="detail-grid detail-grid--stats">
                <div className="detail-stat">
                  <span>Attendance this month</span>
                  <strong>{personalData.attendance_this_month}</strong>
                  <small>{personalData.late_this_month} late day(s)</small>
                </div>
                <div className="detail-stat">
                  <span>Time worked</span>
                  <strong>{minutesToHours(personalData.worked_minutes_this_month)}</strong>
                  <small>This month</small>
                </div>
                <div className="detail-stat">
                  <span>Permission requests</span>
                  <strong>{personalData.pending_permission_requests}</strong>
                  <small>Pending</small>
                </div>
                <div className="detail-stat">
                  <span>Field work</span>
                  <strong>{personalData.pending_field_work}</strong>
                  <small>Pending confirmation</small>
                </div>
              </div>

              <div className="detail-grid" style={{ marginTop: 16 }}>
                <div className="detail-block">
                  <h4>Recent attendance</h4>
                  {(personalData.recent_attendance || []).length ? (
                    (personalData.recent_attendance || []).map((record) => (
                      <p key={record.id} className="detail-block__muted">
                        {formatDate(record.attendance_date)} · {formatTime(record.check_in_at)}–{formatTime(record.check_out_at)} · {minutesToHours(record.worked_minutes)}
                      </p>
                    ))
                  ) : (
                    <p className="cell-muted">No attendance records yet.</p>
                  )}
                </div>
                <div className="detail-block">
                  <h4>Recent requests</h4>
                  {(personalData.recent_permission_requests || []).length ? (
                    (personalData.recent_permission_requests || []).slice(0, 3).map((request) => (
                      <p key={`permission-${request.id}`} className="detail-block__muted">
                        {request.reason} · {formatDate(request.request_date)} · <Badge status={request.status} dot />
                      </p>
                    ))
                  ) : (
                    <p className="cell-muted">No permission requests yet.</p>
                  )}
                  {(personalData.recent_field_work || []).length ? (
                    (personalData.recent_field_work || []).slice(0, 3).map((request) => (
                      <p key={`field-${request.id}`} className="detail-block__muted">
                        {request.title} · {formatDate(request.work_date)} · <Badge status={request.status} dot />
                      </p>
                    ))
                  ) : (
                    <p className="cell-muted">No field-work assignments yet.</p>
                  )}
                </div>
              </div>
            </SectionCard>
          )}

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
