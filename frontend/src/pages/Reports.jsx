import React, { useEffect, useMemo, useState } from 'react';
import { buildQuery, navigate } from '../hooks/useHashRoute';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import { downloadFile, getErrorMessage } from '../api/client';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import StatCard from '../components/StatCard';
import Icon from '../components/Icon';
import Badge from '../components/Badge';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import { ErrorBlock } from '../components/DataState';
import { PageLoader } from '../components/Spinner';
import { Field, SelectInput } from '../components/FormField';
import { ComparisonBars, DonutChart, ProgressBar, StackedBarChart } from '../components/Charts';
import {
  formatDate,
  formatDateLong,
  formatDateTime,
  monthStartISO,
  todayISO,
} from '../utils/format';

function isoShift(date, { days = 0, months = 0 } = {}) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  copy.setMonth(copy.getMonth() + months);
  return copy.toISOString().slice(0, 10);
}

function lastMonthRange() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const last = new Date(now.getFullYear(), now.getMonth(), 0);
  return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
}

const PRESETS = [
  {
    key: 'month',
    label: 'This month',
    range: () => ({ from: monthStartISO(), to: todayISO() }),
  },
  {
    key: 'last-month',
    label: 'Last month',
    range: lastMonthRange,
  },
  {
    key: 'week',
    label: 'Last 7 days',
    range: () => ({ from: isoShift(new Date(), { days: -6 }), to: todayISO() }),
  },
  {
    key: 'year',
    label: 'This year',
    range: () => ({ from: `${new Date().getFullYear()}-01-01`, to: todayISO() }),
  },
];

function matchingPresetKey(range) {
  return PRESETS.find((preset) => {
    const presetRange = preset.range();
    return presetRange.from === range.from && presetRange.to === range.to;
  })?.key || '';
}

function RateCell({ value }) {
  const tone = value >= 90 ? 'green' : value >= 75 ? 'blue' : value >= 50 ? 'amber' : 'rose';
  return (
    <div className="rate-cell">
      <div className={`progress progress--${tone} progress--sm`}>
        <span className="progress__bar" style={{ width: `${Math.max(0, Math.min(100, value || 0))}%` }} />
      </div>
      <span>{value ?? 0}%</span>
    </div>
  );
}

export default function Reports() {
  const { hasPermission } = useAuth();
  const { reference } = useAppData();
  const toast = useToast();

  const [range, setRange] = useState(() => ({ from: monthStartISO(), to: todayISO() }));
  const [departmentId, setDepartmentId] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [staffPositionId, setStaffPositionId] = useState('');
  const [status, setStatus] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [exporting, setExporting] = useState(null);

  const query = buildQuery({
    date_from: range.from,
    date_to: range.to,
    department_id: departmentId || undefined,
    office_id: officeId || undefined,
    user_id: staffId || undefined,
    staff_position_id: staffPositionId || undefined,
    status: status || undefined,
  });

  const { data, loading, error, refresh } = useApi(`/reports/attendance${query}`);
  const report = data;
  const summary = report?.summary;
  const charts = report?.daily || [];

  const officeOptions = useMemo(
    () =>
      reference.offices.filter((office) => !departmentId || String(office.department_id) === String(departmentId)),
    [reference.offices, departmentId]
  );

  const positionOptions = useMemo(
    () => reference.staff_positions.filter((position) => (
      !departmentId || String(position.department_id) === String(departmentId)
    )),
    [reference.staff_positions, departmentId]
  );

  const staffOptions = useMemo(
    () =>
      reference.staff.filter(
        (member) =>
          (!departmentId || String(member.department_id) === String(departmentId)) &&
          (!officeId || String(member.office_id) === String(officeId)) &&
          (!staffPositionId || String(member.staff_position_id) === String(staffPositionId))
      ),
    [reference.staff, departmentId, officeId, staffPositionId]
  );

  useEffect(() => {
    setStaffId('');
  }, [departmentId, officeId, staffPositionId]);

  const applyPreset = (preset) => {
    setRange(preset.range());
  };
  const activePreset = matchingPresetKey(range);

  const exportReport = async (format) => {
    setExporting(format);
    try {
      const extension = format === 'pdf' ? 'pdf' : 'xlsx';
      await downloadFile(`/reports/export/${format}${query}`, `attendance-report-${range.from}-${range.to}.${extension}`);
      toast.success(`Report exported as ${format.toUpperCase()}.`);
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setExporting(null);
    }
  };

  const distribution = summary
    ? [
        { key: 'present', label: 'On time', value: Math.max(0, summary.present - summary.late), color: '#0c8442' },
        { key: 'late', label: 'Late', value: summary.late, color: '#f59e0b' },
        { key: 'absent', label: 'Absent', value: summary.absent, color: '#e11d48' },
        { key: 'leave', label: 'On leave', value: summary.on_leave, color: '#8b5cf6' },
        { key: 'field', label: 'Field work', value: summary.field_work, color: '#06b6d4' },
      ]
    : [];

  const departmentBars = (report?.by_department || []).map((item) => ({
    id: item.id,
    name: item.name,
    total: item.staff,
    present: item.present,
    percent: item.rate,
  }));

  const officeBars = (report?.by_office || []).map((item) => ({
    id: item.id,
    name: item.name,
    total: item.staff,
    present: item.present,
    percent: item.rate,
  }));

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'staff', label: 'By staff' },
    { key: 'daily', label: 'Daily log' },
    { key: 'offices', label: 'Departments & offices' },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Reports & analytics"
        title="Attendance performance"
        description="Analyze presence, punctuality and working hours across your organizational scope."
        actions={
          <>
            {hasPermission('export_reports') && (
              <>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => exportReport('excel')}
                  disabled={Boolean(exporting)}
                >
                  <Icon name="download" size={16} className={exporting === 'excel' ? 'spin' : ''} />
                  Export Excel
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => exportReport('pdf')}
                  disabled={Boolean(exporting)}
                >
                  <Icon name="file-text" size={16} className={exporting === 'pdf' ? 'spin' : ''} />
                  Export PDF
                </button>
              </>
            )}
          </>
        }
        meta={
          report ? (
            <span className="scope-chip">
              <Icon name="chart" size={13} />
              {report.meta?.scope || 'Your scope'} · {report.meta?.working_days ?? 0} working days
            </span>
          ) : null
        }
      />

      <SectionCard title="Report filters" subtitle="Choose a period and narrow the workforce scope" icon="filter" className="filter-card">
        <div className="report-filter-content">
          <div className="report-filter-date-row">
            <Field label="From">
              <input
                type="date"
                className="input"
                value={range.from}
                max={range.to}
                onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))}
              />
            </Field>
            <Field label="To">
              <input
                type="date"
                className="input"
                value={range.to}
                min={range.from}
                max={todayISO()}
                onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))}
              />
            </Field>
            <Field label="Quick range">
              <SelectInput
                value={activePreset}
                onChange={(event) => {
                  const preset = PRESETS.find((item) => item.key === event.target.value);
                  if (preset) applyPreset(preset);
                }}
                placeholder="Custom date range"
              >
                {PRESETS.map((preset) => (
                  <option value={preset.key} key={preset.key}>{preset.label}</option>
                ))}
              </SelectInput>
            </Field>
          </div>

          <div className="report-filter-divider" />

          <div className="report-filter-grid">
            <Field label="Position">
              <SelectInput value={staffPositionId} onChange={(event) => setStaffPositionId(event.target.value)} placeholder="All positions">
                {positionOptions.map((position) => (
                  <option value={position.id} key={position.id}>{position.title}</option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Department">
              <SelectInput
                value={departmentId}
                onChange={(event) => {
                  setDepartmentId(event.target.value);
                  setOfficeId('');
                  setStaffPositionId('');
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
            <Field label="Office">
              <SelectInput value={officeId} onChange={(event) => setOfficeId(event.target.value)} placeholder="All offices">
                {officeOptions.map((office) => (
                  <option value={office.id} key={office.id}>
                    {office.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Staff member">
              <SelectInput value={staffId} onChange={(event) => setStaffId(event.target.value)} placeholder="All staff">
                {staffOptions.map((member) => (
                  <option value={member.id} key={member.id}>
                    {member.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Attendance status">
              <SelectInput value={status} onChange={(event) => setStatus(event.target.value)} placeholder="All statuses">
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="half_day">Half day</option>
              </SelectInput>
            </Field>
          </div>

          <div className="report-filter-actions">
            <span className="report-filter-hint">Results update as you change filters.</span>
            <button type="button" className="btn btn--outline btn--sm" onClick={() => refresh()}>
              <Icon name="refresh" size={15} className={loading ? 'spin' : ''} />
              Refresh report
            </button>
          </div>
        </div>
      </SectionCard>

      {loading && !report && <PageLoader label="Generating attendance report…" />}
      {error && !report && <ErrorBlock message={error} onRetry={refresh} />}

      {report && (
        <>
          <div className="stats-grid stats-grid--demo">
            <StatCard icon="users" tone="violet" label="Staff in scope" value={summary?.total_staff ?? 0} hint={report.meta?.scope} />
            <StatCard
              icon="check-circle"
              tone="green"
              label="Attendance rate"
              value={`${summary?.attendance_rate ?? 0}%`}
              hint={`${summary?.present ?? 0} present records`}
            />
            <StatCard
              icon="clock"
              tone="amber"
              label="Late arrivals"
              value={summary?.late ?? 0}
              hint={`${summary?.late_rate ?? 0}% of present records`}
            />
            <StatCard
              icon="user-x"
              tone="rose"
              label="Absences"
              value={summary?.absent ?? 0}
              hint={`${summary?.on_leave ?? 0} on leave · ${summary?.field_work ?? 0} field`}
            />
            <StatCard icon="timer" tone="cyan" label="Total hours" value={`${summary?.total_hours ?? 0}h`} hint={`${summary?.average_hours ?? 0}h average`} />
            <StatCard
              icon="power"
              tone="blue"
              label="Checked out"
              value={summary?.checked_out ?? 0}
              hint={`${report.meta?.days ?? 0} day range`}
            />
          </div>

          <div className="toolbar-row">
            <div className="segmented" role="tablist" aria-label="Report views">
              {tabs.map((tab) => (
                <button
                  type="button"
                  key={tab.key}
                  className={activeTab === tab.key ? 'is-active' : ''}
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="toolbar-row__hint">
              <Icon name="clock" size={13} />
              Generated {report.meta?.generated_at ? formatDateTime(report.meta.generated_at) : 'just now'}
            </span>
          </div>

          {activeTab === 'overview' && (
            <>
              <div className="dashboard-grid dashboard-grid--wide">
                <SectionCard
                  title="Attendance trend"
                  subtitle={`${formatDate(report.meta?.date_from)} – ${formatDate(report.meta?.date_to)}`}
                  icon="bar-chart"
                >
                  <StackedBarChart
                    data={charts}
                    series={['present', 'late', 'absent']}
                    labels={{ present: 'Present', late: 'Late', absent: 'Absent' }}
                    colors={{ present: '#0c8442', late: '#f59e0b', absent: '#e2e8f0' }}
                    height={260}
                  />
                </SectionCard>

                <SectionCard title="Outcome distribution" subtitle="Employee-days by attendance outcome" icon="pie-chart">
                  <DonutChart
                    items={distribution}
                    centerValue={`${summary?.attendance_rate ?? 0}%`}
                    centerLabel="Attendance"
                    size={156}
                    thickness={13}
                  />
                  <div className="report-mini-metrics">
                    <ProgressBar label="Attendance rate" value={summary?.attendance_rate ?? 0} tone="blue" />
                    <ProgressBar label="Punctuality rate" value={summary?.late_rate ? 100 - summary.late_rate : 100} tone="green" />
                  </div>
                </SectionCard>
              </div>

              <div className="dashboard-grid">
                <SectionCard title="Department comparison" subtitle="Attendance rate for the selected period" icon="building">
                  <ComparisonBars items={departmentBars} emptyLabel="No department breakdown is available for this period." />
                </SectionCard>
                <SectionCard title="Office comparison" subtitle="Attendance rate for the selected period" icon="briefcase">
                  <ComparisonBars items={officeBars} emptyLabel="No office breakdown is available for this period." />
                </SectionCard>
              </div>
            </>
          )}

          {activeTab === 'staff' && (
            <SectionCard
              title="Attendance by staff"
              subtitle={`${report.by_staff?.length || 0} staff member(s) · ${formatDate(report.meta?.date_from)} to ${formatDate(report.meta?.date_to)}`}
              icon="users"
              flush
            >
              {report.by_staff?.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Staff member</th>
                        <th>Department</th>
                        <th>Office</th>
                        <th>Position</th>
                        <th>Present</th>
                        <th>Late</th>
                        <th>Absent</th>
                        <th>Leave</th>
                        <th>Field</th>
                        <th>Hours</th>
                        <th>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.by_staff.map((member) => (
                        <tr key={member.id}>
                          <td>
                            <div className="table-person">
                              <Avatar name={member.name} src={member.avatar_url} size="xs" />
                              <div>
                                <strong>{member.name}</strong>
                                <small>{member.employee_code || '—'}</small>
                              </div>
                            </div>
                          </td>
                          <td>{member.department || '—'}</td>
                          <td>{member.office || '—'}</td>
                          <td>{member.position || '—'}</td>
                          <td><span className="metric-pill metric-pill--green">{member.present}</span></td>
                          <td><span className="metric-pill metric-pill--amber">{member.late}</span></td>
                          <td><span className="metric-pill metric-pill--rose">{member.absent}</span></td>
                          <td>{member.leave_days}</td>
                          <td>{member.field_days}</td>
                          <td>{member.hours}h</td>
                          <td><RateCell value={member.rate} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon="users" title="No staff in scope" description="Adjust the report filters to include staff members." />
              )}
            </SectionCard>
          )}

          {activeTab === 'daily' && (
            <SectionCard
              title="Daily breakdown"
              subtitle="Present, absent and away counts for each day in the period"
              icon="calendar"
              flush
            >
              {charts.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Expected</th>
                        <th>Present</th>
                        <th>Late</th>
                        <th>Absent</th>
                        <th>On leave</th>
                        <th>Field work</th>
                        <th>Checked out</th>
                        <th>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {charts.map((day) => (
                        <tr key={day.date} className={day.is_weekend ? 'is-weekend' : ''}>
                          <td>
                            <strong className="cell-primary">{formatDate(day.date, { weekday: 'short' })}</strong>
                            {day.is_weekend && <small className="cell-sub">Weekend</small>}
                          </td>
                          <td>{day.total}</td>
                          <td><span className="metric-pill metric-pill--blue">{day.present}</span></td>
                          <td><span className="metric-pill metric-pill--amber">{day.late}</span></td>
                          <td><span className="metric-pill metric-pill--rose">{day.absent}</span></td>
                          <td>{day.on_leave}</td>
                          <td>{day.field_work}</td>
                          <td>{day.checked_out}</td>
                          <td>{day.rate === null ? '—' : `${day.rate}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon="calendar" title="No daily data" description="No attendance data exists for the selected period." />
              )}
            </SectionCard>
          )}

          {activeTab === 'offices' && (
            <div className="report-tables">
              <SectionCard title="Department performance" subtitle="Presence, punctuality and hours by department" icon="building" flush>
                {report.by_department?.length ? (
                  <div className="table-wrap">
                    <table className="data-table data-table--compact">
                      <thead>
                        <tr>
                          <th>Department</th>
                          <th>Staff</th>
                          <th>Present</th>
                          <th>Late</th>
                          <th>Hours</th>
                          <th>Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.by_department.map((department) => (
                          <tr key={department.id ?? department.name}>
                            <td><strong className="cell-primary">{department.name}</strong></td>
                            <td>{department.staff}</td>
                            <td>{department.present}</td>
                            <td>{department.late}</td>
                            <td>{department.hours}h</td>
                            <td><RateCell value={department.rate} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState icon="building" title="No department data" description="Department metrics are unavailable for this scope." />
                )}
              </SectionCard>

              <SectionCard title="Office performance" subtitle="Presence, punctuality and hours by office" icon="briefcase" flush>
                {report.by_office?.length ? (
                  <div className="table-wrap">
                    <table className="data-table data-table--compact">
                      <thead>
                        <tr>
                          <th>Office</th>
                          <th>Staff</th>
                          <th>Present</th>
                          <th>Late</th>
                          <th>Hours</th>
                          <th>Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.by_office.map((office) => (
                          <tr key={office.id ?? office.name}>
                            <td><strong className="cell-primary">{office.name}</strong></td>
                            <td>{office.staff}</td>
                            <td>{office.present}</td>
                            <td>{office.late}</td>
                            <td>{office.hours}h</td>
                            <td><RateCell value={office.rate} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState icon="briefcase" title="No office data" description="Office metrics are unavailable for this scope." />
                )}
              </SectionCard>
            </div>
          )}

          <div className="report-footer">
            <p>
              <Icon name="info" size={14} />
              Reports are generated server-side from attendance, approved permission requests and approved field work. Times use {reference.timezone || 'the company timezone'}.
            </p>
            <span>Generated {report.meta?.generated_at ? formatDateLong(report.meta.generated_at) : formatDateLong(new Date())}</span>
          </div>
        </>
      )}
    </div>
  );
}
