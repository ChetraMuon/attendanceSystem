import React from 'react';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import StatCard from '../components/StatCard';
import Badge from '../components/Badge';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import { ErrorBlock } from '../components/DataState';
import { DonutChart, StackedBarChart, ComparisonBars } from '../components/Charts';
import AttendancePanel from '../components/AttendancePanel';
import { Skeleton } from '../components/Spinner';
import {
  formatDate,
  formatDateLong,
  formatTime,
  greeting,
  minutesToHours,
  REQUEST_TYPE_LABELS,
} from '../utils/format';
import { navigate } from '../hooks/useHashRoute';

function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton">
      <div className="stats-grid">
        {Array.from({ length: 6 }).map((_, index) => (
          <div className="stat-card" key={index}>
            <Skeleton className="skeleton--avatar" />
            <div>
              <Skeleton className="skeleton--text" style={{ width: '55%' }} />
              <Skeleton className="skeleton--title" style={{ width: '35%', height: 24, marginTop: 8 }} />
            </div>
          </div>
        ))}
      </div>
      <div className="dashboard-grid dashboard-grid--wide">
        <Skeleton style={{ height: 310, borderRadius: 18 }} />
        <Skeleton style={{ height: 310, borderRadius: 18 }} />
      </div>
      <div className="dashboard-grid">
        <Skeleton style={{ height: 280, borderRadius: 18 }} />
        <Skeleton style={{ height: 280, borderRadius: 18 }} />
      </div>
    </div>
  );
}

function WeekStrip({ days = [] }) {
  return (
    <div className="week-strip">
      {days.map((day) => {
        const tone = day.late ? 'late' : day.present ? 'present' : 'absent';
        return (
          <div className={`week-day week-day--${tone}`} key={day.date} title={`${day.label}: ${tone}`}>
            <span className="week-day__label">{day.label}</span>
            <span className="week-day__dot">
              {tone === 'present' && <Icon name="check" size={12} strokeWidth={2.6} />}
              {tone === 'late' && <Icon name="clock" size={12} strokeWidth={2.4} />}
              {tone === 'absent' && <span />}
            </span>
            <span className="week-day__caption">{tone === 'present' ? 'On time' : tone === 'late' ? 'Late' : 'Absent'}</span>
          </div>
        );
      })}
    </div>
  );
}

function RequestList({ requests = [], showUser = false }) {
  if (!requests.length) {
    return (
      <EmptyState
        compact
        icon="inbox"
        title="No pending requests"
        description="New approval requests will appear here as they arrive."
      />
    );
  }

  return (
    <ul className="request-list">
      {requests.map((request) => (
        <li key={request.id}>
          <button type="button" className="request-list__item" onClick={() => navigate('/permission-requests')}>
            {showUser && <Avatar name={request.user?.name || 'Staff'} src={request.user?.avatar_url} size="sm" />}
            <span className={`request-list__icon request-list__icon--${request.type || 'personal'}`}>
              <Icon name={request.type === 'sick' ? 'activity' : 'file-text'} size={16} />
            </span>
            <span className="request-list__copy">
              <strong>{showUser ? request.user?.name : request.reason}</strong>
              <small>
                {showUser ? request.reason : REQUEST_TYPE_LABELS[request.type] || request.type} ·{' '}
                {formatDate(request.request_date)} · {formatTime(request.start_time)}
              </small>
            </span>
            <Badge status={request.status} dot />
            <Icon name="chevron-right" size={15} className="request-list__chevron" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function AttendanceTable({ records = [], showUser = true }) {
  if (!records.length) {
    return (
      <EmptyState
        compact
        icon="calendar"
        title="No attendance records"
        description="Attendance for this period has not been recorded yet."
      />
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table data-table--compact">
        <thead>
          <tr>
            {showUser && <th>Staff</th>}
            <th>Date</th>
            <th>Check in</th>
            <th>Check out</th>
            <th>Hours</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              {showUser && (
                <td>
                  <div className="table-person">
                    <Avatar name={record.user?.name || 'Staff'} src={record.user?.avatar_url} size="xs" />
                    <div>
                      <strong>{record.user?.name || '—'}</strong>
                      <small>{record.user?.employee_code || record.office?.name || ''}</small>
                    </div>
                  </div>
                </td>
              )}
              <td>{formatDate(record.attendance_date)}</td>
              <td>{formatTime(record.check_in_at)}</td>
              <td>{formatTime(record.check_out_at)}</td>
              <td>{minutesToHours(record.worked_minutes)}</td>
              <td>
                <Badge status={record.status} dot />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StaffDashboard({ dashboard, refresh }) {
  const stats = dashboard.stats || [];
  const week = dashboard.charts?.daily || [];
  const recentAttendance = dashboard.recent_attendance || [];
  const recentRequests = dashboard.recent_requests || [];

  return (
    <>
      <div className="dashboard-grid dashboard-grid--staff-hero">
        <AttendancePanel compact onChanged={refresh} />
        <div className="stack">
          <SectionCard
            title="This week"
            subtitle="Your daily attendance rhythm"
            icon="calendar"
            action={
              <button type="button" className="text-link" onClick={() => navigate('/attendance')}>
                History <Icon name="arrow-right" size={14} />
              </button>
            }
          >
            <WeekStrip days={week} />
            <div className="mini-summary">
              <div>
                <span>Present this month</span>
                <strong>{dashboard.stats?.find((item) => item.key === 'present')?.value ?? 0}</strong>
              </div>
              <div>
                <span>Hours worked</span>
                <strong>{dashboard.stats?.find((item) => item.key === 'hours')?.value ?? '0h'}</strong>
              </div>
              <div>
                <span>Approved leave</span>
                <strong>{dashboard.stats?.find((item) => item.key === 'leave')?.value ?? 0}</strong>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Quick actions" icon="navigation" className="quick-actions-card">
            <div className="quick-actions">
              <button type="button" className="quick-action" onClick={() => navigate('/permission-requests?new=1')}>
                <span className="quick-action__icon quick-action__icon--blue">
                  <Icon name="file-text" size={18} />
                </span>
                <span>
                  <strong>Request permission</strong>
                  <small>Time away from work</small>
                </span>
                <Icon name="chevron-right" size={15} />
              </button>
              <button type="button" className="quick-action" onClick={() => navigate('/field-work?new=1')}>
                <span className="quick-action__icon quick-action__icon--cyan">
                  <Icon name="map-pin" size={18} />
                </span>
                <span>
                  <strong>File field work</strong>
                  <small>Off-site assignment</small>
                </span>
                <Icon name="chevron-right" size={15} />
              </button>
              <button type="button" className="quick-action" onClick={() => navigate('/notifications')}>
                <span className="quick-action__icon quick-action__icon--violet">
                  <Icon name="bell" size={18} />
                </span>
                <span>
                  <strong>Notifications</strong>
                  <small>Review request updates</small>
                </span>
                <Icon name="chevron-right" size={15} />
              </button>
            </div>
          </SectionCard>
        </div>
      </div>

      <div className="stats-grid stats-grid--compact">
        {stats.slice(0, 6).map((stat) => (
          <StatCard
            key={stat.key}
            icon={stat.icon}
            tone={stat.tone}
            label={stat.label}
            value={stat.value}
            onClick={() => navigate(stat.key === 'pending' ? '/permission-requests?status=pending' : '/attendance')}
          />
        ))}
      </div>

      <div className="dashboard-grid">
        <SectionCard
          title="Recent attendance"
          subtitle="Your latest recorded shifts"
          icon="clock"
          action={
            <button type="button" className="text-link" onClick={() => navigate('/attendance')}>
              View all <Icon name="arrow-right" size={14} />
            </button>
          }
          flush
        >
          <AttendanceTable records={recentAttendance} showUser={false} />
        </SectionCard>

        <SectionCard
          title="Recent requests"
          subtitle="Latest permission filings"
          icon="file-text"
          action={
            <button type="button" className="text-link" onClick={() => navigate('/permission-requests')}>
              View all <Icon name="arrow-right" size={14} />
            </button>
          }
          flush
        >
          <RequestList requests={recentRequests} />
        </SectionCard>
      </div>
    </>
  );
}

function ManagerDashboard({ dashboard, refresh }) {
  const { user } = useAuth();
  const stats = dashboard.stats || [];
  const attendance = dashboard.attendance || {};
  const charts = dashboard.charts || {};
  const staffToday = dashboard.staff_today || [];
  const recentRequests = dashboard.recent_requests || [];
  const recentAttendance = dashboard.recent_attendance || [];

  const distribution = (charts.status_distribution || []).filter((item) => item.value > 0);
  const pendingTotal = (dashboard.pending?.permission_requests || 0) + (dashboard.pending?.field_work || 0);

  return (
    <>
      {user?.level === 'office' && (
        <div className="dashboard-grid dashboard-grid--staff-hero">
          <AttendancePanel compact onChanged={refresh} />
        </div>
      )}
      <div className="stats-grid">
        {stats.map((stat) => (
          <StatCard
            key={stat.key}
            icon={stat.icon}
            tone={stat.tone}
            label={stat.label}
            value={stat.value}
            hint={
              stat.key === 'present'
                ? `${attendance.present_percent ?? 0}% attendance today`
                : stat.key === 'pending'
                  ? `${dashboard.pending?.permission_requests ?? 0} permission · ${dashboard.pending?.field_work ?? 0} field`
                  : undefined
            }
            onClick={() => {
              const routes = {
                departments: '/departments',
                offices: '/offices',
                staff: '/staff',
                office_users: '/office-users',
                present: '/attendance',
                pending: '/permission-requests?status=pending',
                field_work: '/field-work?status=approved',
                late: '/attendance?status=late',
                absent: '/attendance',
                pending_permissions: '/permission-requests?status=pending',
                pending_field: '/field-work?status=pending',
              };
              if (routes[stat.key]) navigate(routes[stat.key]);
            }}
          />
        ))}
      </div>

      <div className="dashboard-grid dashboard-grid--wide">
        <SectionCard
          title="Attendance trend"
          subtitle="Present, late and absent staff over the last 7 days"
          icon="trending-up"
          action={
            <button type="button" className="text-link" onClick={() => navigate('/reports')}>
              Full report <Icon name="arrow-right" size={14} />
            </button>
          }
        >
          <StackedBarChart
            data={charts.daily || []}
            series={['present', 'late', 'absent']}
            labels={{ present: 'On time', late: 'Late', absent: 'Absent' }}
            colors={{ present: '#0c8442', late: '#f59e0b', absent: '#cbd5e1' }}
          />
        </SectionCard>

        <SectionCard title="Today's status" subtitle={`${attendance.total ?? 0} staff in scope`} icon="pie-chart">
          <DonutChart
            items={
              distribution.length
                ? distribution
                : [{ key: 'present', label: 'Present', value: 0, color: '#0c8442' }]
            }
            centerValue={`${attendance.present_percent ?? 0}%`}
            centerLabel="Present"
            size={156}
            thickness={13}
          />
          <div className="status-summary">
            <div>
              <span className="status-summary__dot" style={{ background: '#0c8442' }} />
              <span>Present</span>
              <strong>{attendance.present ?? 0}</strong>
            </div>
            <div>
              <span className="status-summary__dot" style={{ background: '#f59e0b' }} />
              <span>Late</span>
              <strong>{attendance.late ?? 0}</strong>
            </div>
            <div>
              <span className="status-summary__dot" style={{ background: '#e11d48' }} />
              <span>Absent</span>
              <strong>{attendance.absent ?? 0}</strong>
            </div>
            <div>
              <span className="status-summary__dot" style={{ background: '#8b5cf6' }} />
              <span>On leave</span>
              <strong>{attendance.on_leave ?? 0}</strong>
            </div>
            <div>
              <span className="status-summary__dot" style={{ background: '#06b6d4' }} />
              <span>Field work</span>
              <strong>{attendance.field_work ?? 0}</strong>
            </div>
            <div>
              <span className="status-summary__dot" style={{ background: '#94a3b8' }} />
              <span>Checked out</span>
              <strong>{attendance.checked_out ?? 0}</strong>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="dashboard-grid">
        <SectionCard
          title="Today's roster"
          subtitle="Live attendance by staff member"
          icon="users"
          action={
            <button type="button" className="text-link" onClick={() => navigate('/attendance')}>
              All staff <Icon name="arrow-right" size={14} />
            </button>
          }
          flush
        >
          {staffToday.length ? (
            <div className="table-wrap">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>Office</th>
                    <th>Check in</th>
                    <th>Check out</th>
                    <th>Hours</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {staffToday.map((member) => (
                    <tr key={member.user_id}>
                      <td>
                        <div className="table-person">
                          <Avatar name={member.name} src={member.avatar_url} size="xs" />
                          <div>
                            <strong>{member.name}</strong>
                            <small>{member.employee_code || '—'}</small>
                          </div>
                        </div>
                      </td>
                      <td className="cell-muted">{member.office || '—'}</td>
                      <td>{formatTime(member.check_in_at)}</td>
                      <td>{formatTime(member.check_out_at)}</td>
                      <td>{minutesToHours(member.worked_hours * 60)}</td>
                      <td>
                        <Badge status={member.status} dot />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState compact icon="users" title="No staff in scope" description="Assign staff to your office or department to see them here." />
          )}
        </SectionCard>

        <SectionCard
          title="Pending approvals"
          subtitle={`${pendingTotal} request${pendingTotal === 1 ? '' : 's'} awaiting review`}
          icon="inbox"
          action={
            <button type="button" className="text-link" onClick={() => navigate('/permission-requests?status=pending')}>
              Review <Icon name="arrow-right" size={14} />
            </button>
          }
          flush
        >
          <RequestList requests={recentRequests} showUser />
          <div className="pending-footer">
            <button type="button" className="pending-footer__item" onClick={() => navigate('/permission-requests?status=pending')}>
              <span className="pending-footer__icon pending-footer__icon--blue">
                <Icon name="file-text" size={16} />
              </span>
              <span>
                <strong>{dashboard.pending?.permission_requests ?? 0}</strong>
                <small>Permission requests</small>
              </span>
            </button>
            <button type="button" className="pending-footer__item" onClick={() => navigate('/field-work?status=pending')}>
              <span className="pending-footer__icon pending-footer__icon--cyan">
                <Icon name="map-pin" size={16} />
              </span>
              <span>
                <strong>{dashboard.pending?.field_work ?? 0}</strong>
                <small>Field work requests</small>
              </span>
            </button>
          </div>
        </SectionCard>
      </div>

      <div className="dashboard-grid">
        <SectionCard title="Department attendance" subtitle="Today's presence by department" icon="building">
          <ComparisonBars items={charts.departments || []} emptyLabel="Department comparison is available to administrators and department users." />
        </SectionCard>
        <SectionCard title="Office attendance" subtitle="Today's presence by office" icon="briefcase">
          <ComparisonBars items={charts.offices || []} emptyLabel="Office comparison is available to managers." />
        </SectionCard>
      </div>

      <SectionCard
        title="Latest check-ins"
        subtitle="Most recent attendance activity in your scope"
        icon="activity"
        action={
          <button type="button" className="text-link" onClick={() => navigate('/attendance')}>
            Attendance <Icon name="arrow-right" size={14} />
          </button>
        }
        flush
      >
        <AttendanceTable records={recentAttendance} />
      </SectionCard>
    </>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { reference, refreshReference } = useAppData();
  const { data, loading, error, refresh } = useApi('/dashboard');

  const isStaff = user?.level === 'staff';
  const scopeLabel =
    user?.level === 'admin'
      ? 'across all departments'
      : user?.level === 'department'
        ? `across ${user.department?.name || 'your department'}`
        : `at ${user.office?.name || 'your office'}`;

  const handleRefresh = () => {
    refresh();
    refreshReference(true);
  };

  return (
    <div className="page page--dashboard">
      <PageHeader
        eyebrow={`${greeting()}, ${user?.name?.split(' ')[0] || 'there'}`}
        title={isStaff ? 'Your workday at a glance' : 'Workforce overview'}
        description={
          isStaff
            ? `Here's your attendance, requests and activity for ${formatDateLong(new Date())}.`
            : `Live attendance and pending actions ${scopeLabel} on ${formatDateLong(data?.date || new Date())}.`
        }
        actions={
          <>
            <button type="button" className="btn btn--outline" onClick={handleRefresh}>
              <Icon name="refresh" size={16} className={loading ? 'spin' : ''} />
              Refresh
            </button>
            {!isStaff && (
              <button type="button" className="btn btn--primary" onClick={() => navigate('/reports')}>
                <Icon name="chart" size={16} />
                View reports
              </button>
            )}
            {isStaff && (
              <button type="button" className="btn btn--primary" onClick={() => navigate('/permission-requests?new=1')}>
                <Icon name="plus" size={16} />
                New request
              </button>
            )}
          </>
        }
        meta={
          <span className={`scope-chip scope-chip--${reference.ip_authorized || reference.field_work_ip_exemption ? 'ok' : 'warn'}`}>
            <Icon name={reference.ip_authorized ? 'wifi' : reference.field_work_ip_exemption ? 'briefcase' : 'shield'} size={13} />
            {reference.ip_authorized
              ? `Authorized network ${reference.client_ip || ''}`
              : reference.field_work_ip_exemption
                ? 'Approved field work — off-site attendance allowed'
                : 'Network unverified — attendance restricted'}
          </span>
        }
      />

      {loading && !data && <DashboardSkeleton />}
      {error && !data && <ErrorBlock message={error} onRetry={refresh} />}

      {data && (
        isStaff ? (
          <StaffDashboard dashboard={data} refresh={refresh} />
        ) : (
          <ManagerDashboard dashboard={data} refresh={refresh} />
        )
      )}
    </div>
  );
}
