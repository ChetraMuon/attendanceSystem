import React, { useEffect, useState } from 'react';
import useApi from '../hooks/useApi';
import useDebounce from '../hooks/useDebounce';
import { buildQuery } from '../hooks/useHashRoute';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import StatCard from '../components/StatCard';
import SearchInput from '../components/SearchInput';
import Pagination from '../components/Pagination';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import MiniMap from '../components/MiniMap';
import AttendancePanel from '../components/AttendancePanel';
import { ErrorBlock } from '../components/DataState';
import { TableSkeleton } from '../components/Spinner';
import { Field, SelectInput } from '../components/FormField';
import {
  formatDate,
  formatTime,
  minutesToHours,
  monthStartISO,
  todayISO,
  STATUS_LABELS,
} from '../utils/format';

function AttendanceDetailModal({ record, open, onClose }) {
  if (!record) return null;
  const location = record.locations?.[0];
  const checkOutLocation = record.locations?.find((item) => item.type === 'check_out');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={record.user?.name ? `${record.user.name} · ${formatDate(record.attendance_date)}` : `Attendance · ${formatDate(record.attendance_date)}`}
      subtitle={record.user?.employee_code ? `Employee ${record.user.employee_code}` : record.office?.name}
      icon="calendar-check"
      size="md"
    >
      <div className="detail-grid detail-grid--stats">
        <div className="detail-stat">
          <span>Check in</span>
          <strong>{formatTime(record.check_in_at)}</strong>
          <small>{record.check_in_ip || '—'}</small>
        </div>
        <div className="detail-stat">
          <span>Check out</span>
          <strong>{formatTime(record.check_out_at)}</strong>
          <small>{record.check_out_ip || '—'}</small>
        </div>
        <div className="detail-stat">
          <span>Time worked</span>
          <strong>{minutesToHours(record.worked_minutes)}</strong>
          <small>{record.late_minutes ? `${record.late_minutes} minutes late` : 'On schedule'}</small>
        </div>
        <div className="detail-stat">
          <span>Status</span>
          <strong className="detail-stat__badge">
            <Badge status={record.status} dot />
          </strong>
          <small>{record.office?.name || 'No office'}</small>
        </div>
      </div>

      {record.notes && (
        <div className="detail-note">
          <Icon name="edit" size={15} />
          <p>{record.notes}</p>
        </div>
      )}

      <div className="detail-section-title">
        <h4>Location evidence</h4>
        <span>{record.locations?.length || 0} capture(s)</span>
      </div>

      {record.locations?.length ? (
        <div className="location-evidence">
          {record.locations.map((item) => (
            <div className="location-evidence__item" key={item.id}>
              <div className="location-evidence__meta">
                <Badge tone={item.type === 'check_in' ? 'success' : 'cyan'}>
                  {item.type === 'check_in' ? 'Check in' : 'Check out'}
                </Badge>
                <span>{item.ip_address}</span>
                {item.accuracy && <span>±{Math.round(item.accuracy)}m</span>}
              </div>
              {item.address && <p className="location-evidence__address">{item.address}</p>}
            </div>
          ))}
          <MiniMap
            latitude={location.latitude}
            longitude={location.longitude}
            label={`${record.user?.name || 'Staff'} · check-in location`}
            height={220}
          />
          {checkOutLocation && checkOutLocation.id !== location.id && (
            <p className="location-evidence__hint">
              Check-out was captured at {Number(checkOutLocation.latitude).toFixed(5)}, {Number(checkOutLocation.longitude).toFixed(5)}.
            </p>
          )}
        </div>
      ) : (
        <EmptyState compact icon="map-pin" title="No location captured" description="This record has no GPS evidence attached." />
      )}
    </Modal>
  );
}

function StaffHistory({ offices }) {
  const { reference } = useAppData();
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState(monthStartISO());
  const [to, setTo] = useState(todayISO());
  const [status, setStatus] = useState('');
  const [detail, setDetail] = useState(null);

  const url = `/attendance/history${buildQuery({ page, per_page: 15, date_from: from, date_to: to, status })}`;
  const { data, meta, loading, error, refresh } = useApi(url);

  useEffect(() => setPage(1), [from, to, status]);

  return (
    <SectionCard
      title="Attendance history"
      subtitle="Your recorded shifts, working hours and location evidence"
      icon="calendar"
      action={
        <button type="button" className="btn btn--outline btn--sm" onClick={() => refresh()}>
          <Icon name="refresh" size={15} className={loading ? 'spin' : ''} />
          Refresh
        </button>
      }
      flush
    >
      <div className="filters-bar filters-bar--wrap">
        <Field label="From">
          <input type="date" className="input" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
        </Field>
        <Field label="To">
          <input type="date" className="input" value={to} min={from} max={todayISO()} onChange={(event) => setTo(event.target.value)} />
        </Field>
        <Field label="Status">
          <SelectInput value={status} onChange={(event) => setStatus(event.target.value)} placeholder="All statuses">
            <option value="present">Present</option>
            <option value="late">Late</option>
          </SelectInput>
        </Field>
        <div className="filters-bar__meta">
          <Icon name="globe" size={14} />
          Captured from {reference.client_ip || 'current network'}
        </div>
      </div>

      {loading && !data && <TableSkeleton rows={6} columns={6} />}
      {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
      {data && !data.length && (
        <EmptyState
          icon="calendar"
          title="No attendance records"
          description="Your check-ins for this period will appear here once recorded."
        />
      )}

      {data && data.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Check in 1</th>
                  <th>Check out 1</th>
                  <th>Check in 2</th>
                  <th>Check out 2</th>
                  <th>Hours</th>
                  <th>Late</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <strong className="cell-primary">{formatDate(record.attendance_date, { weekday: 'short' })}</strong>
                      <small className="cell-sub">{record.office?.name || '—'}</small>
                    </td>
                    <td>{formatTime(record.check_in_at)}</td>
                    <td>{formatTime(record.check_out_at)}</td>
                    <td>{formatTime(record.check_in_at_2)}</td>
                    <td>{formatTime(record.check_out_at_2)}</td>
                    <td>{minutesToHours(record.worked_minutes)}</td>
                    <td className={record.late_minutes ? 'cell-warning' : 'cell-muted'}>
                      {record.late_minutes ? `${record.late_minutes} min` : '—'}
                    </td>
                    <td>
                      <Badge status={record.status} dot />
                    </td>
                    <td className="cell-actions">
                      <button type="button" className="icon-button icon-button--sm" onClick={() => setDetail(record)} aria-label="View attendance details">
                        <Icon name="eye" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPage={setPage} />
        </>
      )}

      <AttendanceDetailModal record={detail} open={Boolean(detail)} onClose={() => setDetail(null)} />
    </SectionCard>
  );
}

function ManagerAttendance() {
  const { user } = useAuth();
  const { reference } = useAppData();
  const [view, setView] = useState('roster');
  const [date, setDate] = useState(todayISO());
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState(monthStartISO());
  const [to, setTo] = useState(todayISO());
  const [officeId, setOfficeId] = useState('');
  const [detail, setDetail] = useState(null);
  const debouncedSearch = useDebounce(search);

  useEffect(() => {
    setPage(1);
  }, [date, debouncedSearch, officeId]);

  const rosterUrl =
    view === 'roster'
      ? `/attendance/today${buildQuery({ date, search: debouncedSearch, office_id: officeId, page, per_page: 15 })}`
      : null;

  const roster = useApi(rosterUrl);

  const historyUrl =
    view === 'history'
      ? `/attendance/history${buildQuery({
          page,
          per_page: 15,
          date_from: from,
          date_to: to,
          status,
          office_id: officeId,
        })}`
      : null;

  const history = useApi(historyUrl);

  useEffect(() => {
    setPage(1);
  }, [from, to, status]);

  const summary = roster.data?.summary || {};
  const records = roster.data?.records || [];
  const historyRecords = history.data || [];

  return (
    <>
      <div className="stats-grid stats-grid--5">
        <StatCard icon="users" tone="violet" label="Staff in scope" value={summary.total ?? '—'} />
        <StatCard icon="check-circle" tone="green" label="Present" value={summary.present ?? '—'} />
        <StatCard icon="clock" tone="amber" label="Late" value={summary.late ?? '—'} />
        <StatCard icon="power" tone="cyan" label="Checked out" value={summary.checked_out ?? '—'} />
        <StatCard icon="user-x" tone="rose" label="Absent" value={summary.absent ?? '—'} />
      </div>

      <div className="toolbar-row">
        <div className="segmented" role="tablist" aria-label="Attendance views">
          <button type="button" className={view === 'roster' ? 'is-active' : ''} onClick={() => { setView('roster'); setPage(1); }}>
            <Icon name="users" size={15} />
            Daily roster
          </button>
          <button type="button" className={view === 'history' ? 'is-active' : ''} onClick={() => { setView('history'); setPage(1); }}>
            <Icon name="calendar" size={15} />
            History
          </button>
        </div>
        <span className="toolbar-row__hint">
          <Icon name={reference.ip_authorized ? 'wifi' : 'shield'} size={14} />
          {reference.ip_authorized ? 'Live company network' : 'Network unverified'}
        </span>
      </div>

      {view === 'roster' && (
        <SectionCard
          title="Daily attendance roster"
          subtitle="Live check-in status for every staff member in your scope"
          icon="calendar-check"
          action={
            <div className="section-actions">
              <input
                type="date"
                className="input input--sm"
                value={date}
                max={todayISO()}
                onChange={(event) => setDate(event.target.value)}
              />
              <button type="button" className="btn btn--outline btn--sm" onClick={() => roster.refresh()}>
                <Icon name="refresh" size={15} className={roster.loading ? 'spin' : ''} />
                Refresh
              </button>
            </div>
          }
          flush
        >
          <div className="filters-bar">
            <SearchInput value={search} onChange={setSearch} placeholder="Search staff name or employee code…" />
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
            <span className="filters-bar__meta">
              {summary.present ?? 0} of {summary.total ?? 0} present
            </span>
          </div>

          {roster.loading && !roster.data && <TableSkeleton rows={7} columns={6} />}
          {roster.error && !roster.data && <div className="section-pad"><ErrorBlock message={roster.error} onRetry={roster.refresh} /></div>}
          {records.length === 0 && roster.data && (
            <EmptyState icon="users" title="No staff found" description="Try a different date, search term or office." />
          )}
          {records.length > 0 && (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Staff</th>
                      <th>Office</th>
                      <th>Check in 1</th>
                      <th>Check out 1</th>
                      <th>Check in 2</th>
                      <th>Check out 2</th>
                      <th>Hours</th>
                      <th>Status</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((row) => (
                      <tr key={row.user.id}>
                        <td>
                          <div className="table-person">
                            <Avatar name={row.user.name} size="xs" />
                            <div>
                              <strong>{row.user.name}</strong>
                              <small>{row.user.employee_code || '—'} · {row.user.department}</small>
                            </div>
                          </div>
                        </td>
                        <td>{row.user.office || '—'}</td>
                        <td>{formatTime(row.attendance?.check_in_at)}</td>
                        <td>{formatTime(row.attendance?.check_out_at)}</td>
                        <td>{formatTime(row.attendance?.check_in_at_2)}</td>
                        <td>{formatTime(row.attendance?.check_out_at_2)}</td>
                        <td>{row.attendance ? minutesToHours(row.attendance.worked_minutes) : '—'}</td>
                        <td>
                          <Badge status={row.status} dot />
                        </td>
                        <td className="cell-actions">
                          {row.attendance ? (
                            <button
                              type="button"
                              className="icon-button icon-button--sm"
                              onClick={() => setDetail({ ...row.attendance, user: { ...row.user, name: row.user.name } })}
                              aria-label={`View ${row.user.name}'s attendance`}
                            >
                              <Icon name="eye" size={16} />
                            </button>
                          ) : (
                            <span className="cell-muted">No record</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={roster.meta} onPage={setPage} />
            </>
          )}
        </SectionCard>
      )}

      {view === 'history' && (
        <SectionCard
          title="Attendance history"
          subtitle="Filter and audit recorded shifts across your scope"
          icon="activity"
          flush
        >
          <div className="filters-bar filters-bar--wrap">
            <Field label="From">
              <input type="date" className="input" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
            </Field>
            <Field label="To">
              <input type="date" className="input" value={to} min={from} max={todayISO()} onChange={(event) => setTo(event.target.value)} />
            </Field>
            <Field label="Status">
              <SelectInput value={status} onChange={(event) => setStatus(event.target.value)} placeholder="All statuses">
                {Object.entries(STATUS_LABELS)
                  .filter(([key]) => ['present', 'late', 'absent', 'half_day'].includes(key))
                  .map(([key, label]) => (
                    <option value={key} key={key}>{label}</option>
                  ))}
              </SelectInput>
            </Field>
            <Field label="Office">
              <SelectInput value={officeId} onChange={(event) => setOfficeId(event.target.value)} placeholder="All offices">
                {reference.offices.map((office) => (
                  <option value={office.id} key={office.id}>{office.name}</option>
                ))}
              </SelectInput>
            </Field>
            <button type="button" className="btn btn--outline btn--sm filters-bar__button" onClick={() => history.refresh()}>
              <Icon name="refresh" size={15} className={history.loading ? 'spin' : ''} />
              Apply
            </button>
          </div>

          {history.loading && !history.data && <TableSkeleton rows={8} columns={6} />}
          {history.error && !history.data && <div className="section-pad"><ErrorBlock message={history.error} onRetry={history.refresh} /></div>}
          {historyRecords.length === 0 && history.data && (
            <EmptyState icon="calendar" title="No records found" description="Adjust the filters to broaden the search." />
          )}
          {historyRecords.length > 0 && (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Staff</th>
                      <th>Date</th>
                      <th>Check in 1</th>
                      <th>Check out 1</th>
                      <th>Check in 2</th>
                      <th>Check out 2</th>
                      <th>Hours</th>
                      <th>Status</th>
                      <th>Location</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {historyRecords.map((record) => (
                      <tr key={record.id}>
                        <td>
                          <div className="table-person">
                            <Avatar name={record.user?.name || 'Staff'} size="xs" />
                            <div>
                              <strong>{record.user?.name || '—'}</strong>
                              <small>{record.user?.employee_code || record.office?.name}</small>
                            </div>
                          </div>
                        </td>
                        <td>{formatDate(record.attendance_date)}</td>
                        <td>{formatTime(record.check_in_at)}</td>
                        <td>{formatTime(record.check_out_at)}</td>
                        <td>{formatTime(record.check_in_at_2)}</td>
                        <td>{formatTime(record.check_out_at_2)}</td>
                        <td>{minutesToHours(record.worked_minutes)}</td>
                        <td><Badge status={record.status} dot /></td>
                        <td>
                          {record.locations?.[0] ? (
                            <span className="location-chip">
                              <Icon name="map-pin" size={13} />
                              {Number(record.locations[0].latitude).toFixed(3)}, {Number(record.locations[0].longitude).toFixed(3)}
                            </span>
                          ) : (
                            <span className="cell-muted">—</span>
                          )}
                        </td>
                        <td className="cell-actions">
                          <button type="button" className="icon-button icon-button--sm" onClick={() => setDetail(record)} aria-label="View record">
                            <Icon name="eye" size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={history.meta} onPage={setPage} />
            </>
          )}
        </SectionCard>
      )}

      <AttendanceDetailModal record={detail} open={Boolean(detail)} onClose={() => setDetail(null)} />
    </>
  );
}

export default function Attendance() {
  const { user } = useAuth();
  const { reference } = useAppData();
  const isStaff = user?.level === 'staff';

  return (
    <div className="page">
      <PageHeader
        eyebrow="Attendance"
        title={isStaff ? 'My attendance' : 'Attendance control'}
        description={
          isStaff
            ? 'Check in from an authorized company network. Your GPS position and timestamp are recorded.'
            : 'Monitor today’s roster, audit attendance history and review location evidence.'
        }
        meta={
          <span className="scope-chip">
            <Icon name="globe" size={13} />
            {reference.ip_authorized ? `Authorized · ${reference.client_ip}` : `Restricted · ${reference.client_ip || 'unknown IP'}`}
          </span>
        }
      />

      {isStaff ? (
        <>
          <AttendancePanel onChanged={() => {}} />
          <StaffHistory offices={reference.offices} />
        </>
      ) : (
        <ManagerAttendance />
      )}
    </div>
  );
}
