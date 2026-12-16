import React, { useEffect, useState } from 'react';
import useApi from '../hooks/useApi';
import useDebounce from '../hooks/useDebounce';
import { buildQuery } from '../hooks/useHashRoute';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import SearchInput from '../components/SearchInput';
import Pagination from '../components/Pagination';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { ErrorBlock } from '../components/DataState';
import { TableSkeleton } from '../components/Spinner';
import { Field, TextInput } from '../components/FormField';
import { formatDateTime, relativeTime } from '../utils/format';

const ACTION_TONES = {
  auth: 'blue',
  attendance: 'green',
  permission: 'violet',
  field: 'cyan',
  staff: 'amber',
  user: 'amber',
  role: 'violet',
  company: 'cyan',
  report: 'blue',
  profile: 'slate',
  department: 'blue',
  office: 'blue',
};

function actionTone(action = '') {
  const prefix = action.split('.')[0];
  if (action.includes('rejected') || action.includes('deleted') || action.includes('deactivated')) return 'danger';
  return ACTION_TONES[prefix] || 'slate';
}

function LogDetail({ log, open, onClose }) {
  if (!log) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Audit entry"
      title={log.description || log.action}
      subtitle={formatDateTime(log.created_at)}
      icon="activity"
      size="md"
      footer={
        <button type="button" className="btn btn--outline" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="detail-grid detail-grid--stats">
        <div className="detail-stat">
          <span>Action</span>
          <strong className="detail-stat__small"><code>{log.action}</code></strong>
          <small>{relativeTime(log.created_at)}</small>
        </div>
        <div className="detail-stat">
          <span>Actor</span>
          <strong>{log.user?.name || 'System'}</strong>
          <small>{log.user?.email || 'Automated process'}</small>
        </div>
        <div className="detail-stat">
          <span>Source IP</span>
          <strong className="detail-stat__small">{log.ip_address || '—'}</strong>
          <small>Server-observed address</small>
        </div>
        <div className="detail-stat">
          <span>Subject</span>
          <strong className="detail-stat__small">
            {log.subject_type ? log.subject_type.split('\\').pop() : '—'}
          </strong>
          <small>{log.subject_id ? `Record #${log.subject_id}` : 'No linked record'}</small>
        </div>
      </div>

      <div className="detail-block">
        <h4>Description</h4>
        <p>{log.description || 'No description recorded.'}</p>
      </div>

      {log.properties && Object.keys(log.properties).length > 0 && (
        <div className="detail-block">
          <h4>Recorded properties</h4>
          <pre className="json-block">{JSON.stringify(log.properties, null, 2)}</pre>
        </div>
      )}
    </Modal>
  );
}

export default function ActivityLogs() {
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const debouncedSearch = useDebounce(search);
  const debouncedAction = useDebounce(action);

  const url = `/activity-logs${buildQuery({
    page,
    per_page: 25,
    search: debouncedSearch || undefined,
    action: debouncedAction || undefined,
    date_from: from || undefined,
    date_to: to || undefined,
  })}`;

  const { data, meta, loading, error, refresh } = useApi(url);
  const logs = data || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, debouncedAction, from, to]);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Security & accountability"
        title="Activity logs"
        description="A tamper-evident trail of authentication, attendance, approvals and administrative changes."
        actions={
          <button type="button" className="btn btn--outline" onClick={() => refresh()}>
            <Icon name="refresh" size={16} className={loading ? 'spin' : ''} />
            Refresh trail
          </button>
        }
        meta={
          <span className="scope-chip">
            <Icon name="activity" size={13} />
            {meta ? `${meta.total} event${meta.total === 1 ? '' : 's'}` : 'Loading activity…'}
          </span>
        }
      />

      <SectionCard title="Audit trail" subtitle="Newest events first. Scoped to the accounts you can manage." icon="activity" flush>
        <div className="filters-bar filters-bar--wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="Search description or IP address…" />
          <Field label="Action contains">
            <TextInput value={action} onChange={(event) => setAction(event.target.value)} placeholder="e.g. attendance, role, auth" />
          </Field>
          <Field label="From">
            <input type="date" className="input" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
          </Field>
          <Field label="To">
            <input type="date" className="input" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
          </Field>
          <button type="button" className="btn btn--outline btn--sm filters-bar__button" onClick={() => refresh()}>
            <Icon name="refresh" size={15} className={loading ? 'spin' : ''} />
            Apply
          </button>
        </div>

        {loading && !data && <TableSkeleton rows={10} columns={5} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
        {!loading && !error && logs.length === 0 && (
          <EmptyState icon="activity" title="No activity found" description="Try widening the date range or clearing the action filter." />
        )}

        {logs.length > 0 && (
          <>
            <ul className="activity-feed">
              {logs.map((log) => (
                <li key={log.id}>
                  <button type="button" className="activity-item" onClick={() => setSelected(log)}>
                    <span className={`activity-item__marker activity-item__marker--${actionTone(log.action)}`}>
                      <Icon name={log.action.startsWith('auth') ? 'lock' : log.action.includes('attendance') ? 'clock' : log.action.includes('role') ? 'shield' : 'activity'} size={15} />
                    </span>
                    <span className="activity-item__body">
                      <span className="activity-item__top">
                        <strong>{log.description || log.action}</strong>
                        <time>{relativeTime(log.created_at)}</time>
                      </span>
                      <span className="activity-item__meta">
                        <Badge tone={actionTone(log.action)}>{log.action}</Badge>
                        {log.user ? (
                          <span className="activity-item__user">
                            <Avatar name={log.user.name} src={log.user.avatar_url} size="xxs" />
                            {log.user.name}
                          </span>
                        ) : (
                          <span className="activity-item__user">System</span>
                        )}
                        {log.ip_address && (
                          <span className="activity-item__ip">
                            <Icon name="globe" size={12} />
                            {log.ip_address}
                          </span>
                        )}
                        <span className="activity-item__time">{formatDateTime(log.created_at)}</span>
                      </span>
                    </span>
                    <Icon name="chevron-right" size={15} className="activity-item__chevron" />
                  </button>
                </li>
              ))}
            </ul>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </SectionCard>

      <LogDetail log={selected} open={Boolean(selected)} onClose={() => setSelected(null)} />
    </div>
  );
}
