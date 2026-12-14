import React, { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import Spinner from '../components/Spinner';
import { TextInput, Field } from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../api/client';
import { navigate } from '../hooks/useHashRoute';

const DEMO_PASSWORD = 'Password@123';

const DEMO_ACCOUNTS = [
  { label: 'Administrator', email: 'admin@attendance.test', icon: 'shield', tone: 'violet' },
  { label: 'Department user', email: 'department@attendance.test', icon: 'building', tone: 'blue' },
  { label: 'Office user', email: 'office@attendance.test', icon: 'briefcase', tone: 'cyan' },
  { label: 'Staff', email: 'staff@attendance.test', icon: 'user', tone: 'emerald' },
];

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true });
  }, [isAuthenticated]);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login({ login: loginValue.trim(), password });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to sign in. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const useDemo = (email) => {
    setLoginValue(email);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  return (
    <div className="auth-screen">
      <section className="auth-brand">
        <div className="auth-brand__glow auth-brand__glow--one" />
        <div className="auth-brand__glow auth-brand__glow--two" />

        <a className="auth-logo" href="#/login">
          <span className="auth-logo__mark">
            <Icon name="check" size={22} strokeWidth={2.7} />
          </span>
          <span>
            <strong>AttendanceHub</strong>
            <small>Workforce control center</small>
          </span>
        </a>

        <div className="auth-brand__content">
          <span className="auth-brand__eyebrow">
            <Icon name="shield" size={15} />
            Enterprise attendance, simplified
          </span>
          <h1>
            Every shift,
            <br />
            <span>accounted for.</span>
          </h1>
          <p>
            One secure workspace for attendance, approvals, field work and workforce analytics —
            across every department and office.
          </p>

          <ul className="auth-features">
            <li>
              <span>
                <Icon name="wifi" size={17} />
              </span>
              <div>
                <strong>Company network enforcement</strong>
                <p>Check-ins are only accepted from authorized office IP ranges.</p>
              </div>
            </li>
            <li>
              <span>
                <Icon name="map-pin" size={17} />
              </span>
              <div>
                <strong>GPS & photo verified</strong>
                <p>Every request carries location evidence and timestamped photos.</p>
              </div>
            </li>
            <li>
              <span>
                <Icon name="shield" size={17} />
              </span>
              <div>
                <strong>Dynamic role-based access</strong>
                <p>Permissions cascade through admin, department, office and staff levels.</p>
              </div>
            </li>
          </ul>
        </div>

        <div className="auth-brand__footer">
          <div className="auth-brand__stat">
            <strong>4</strong>
            <span>Access levels</span>
          </div>
          <div className="auth-brand__stat">
            <strong>100%</strong>
            <span>Server-side validation</span>
          </div>
          <div className="auth-brand__stat">
            <strong>AES</strong>
            <span>Encrypted secrets</span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-card__mobile-logo">
            <span className="auth-logo__mark">
              <Icon name="check" size={20} strokeWidth={2.7} />
            </span>
            <strong>AttendanceHub</strong>
          </div>

          <div className="auth-card__header">
            <span className="auth-card__eyebrow">Welcome back</span>
            <h2>Sign in to your workspace</h2>
            <p>Use your company email or username to continue.</p>
          </div>

          {error && (
            <div className="inline-alert inline-alert--danger" role="alert">
              <Icon name="alert-circle" size={18} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={submit}>
            <Field label="Email or username" htmlFor="login" required>
              <TextInput
                id="login"
                name="login"
                type="text"
                autoComplete="username"
                placeholder="you@company.com"
                icon="mail"
                value={loginValue}
                onChange={(event) => setLoginValue(event.target.value)}
                required
                autoFocus
              />
            </Field>

            <Field label="Password" htmlFor="password" required>
              <div className="password-input">
                <TextInput
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  icon="lock"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-input__toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Icon name={showPassword ? 'eye-off' : 'eye'} size={17} />
                </button>
              </div>
            </Field>

            <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={loading}>
              {loading ? <Spinner size="sm" /> : <Icon name="logout" size={17} />}
              {loading ? 'Signing in…' : 'Sign in securely'}
            </button>
          </form>

          <div className="demo-accounts">
            <button type="button" className="demo-accounts__toggle" onClick={() => setDemoOpen((current) => !current)}>
              <span>
                <Icon name="users" size={15} />
                Demo accounts
              </span>
              <Icon name={demoOpen ? 'chevron-up' : 'chevron-down'} size={15} />
            </button>

            {demoOpen && (
              <div className="demo-accounts__panel">
                <p>
                  Quick sign-in for evaluation. Password for every demo account:
                  <code>{DEMO_PASSWORD}</code>
                </p>
                <div className="demo-accounts__grid">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      className={`demo-account demo-account--${account.tone}`}
                      onClick={() => useDemo(account.email)}
                    >
                      <span className="demo-account__icon">
                        <Icon name={account.icon} size={16} />
                      </span>
                      <span>
                        <strong>{account.label}</strong>
                        <small>{account.email}</small>
                      </span>
                    </button>
                  ))}
                </div>
                <p className="demo-accounts__hint">
                  Click an account to fill the form, then press <strong>Sign in securely</strong>.
                </p>
              </div>
            )}
          </div>

          <div className="auth-card__footer">
            <span>
              <Icon name="lock" size={13} />
              Protected by company network rules
            </span>
            <span className="auth-card__version">v1.0</span>
          </div>
        </div>
      </section>
    </div>
  );
}
