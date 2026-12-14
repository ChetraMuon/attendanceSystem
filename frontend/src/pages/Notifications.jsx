import React, { useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import useApi from '../hooks/useApi';
import { buildQuery, navigate } from '../hooks/useHashRoute';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import Pagination from '../components/Pagination';
import Icon from '../components/Icon';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import { ErrorBlock } from '../components/DataState';
import { TableSkeleton } from '../components/Spinner';
import { relativeTime, formatDateTime } from '../utils/format';

const TYPE_META = {
  success: { icon: 'check-circle', tone: 'green' },
  approved: { icon: 'check-circle', tone: 'green' },
  error: { icon: 'alert-circle', tone: 'rose' },
  rejected: { icon: 'alert-circle', tone: 'rose' },
  warning: { icon: 'alert-triangle', tone: 'amber' },
  request: { icon: 'file-text', tone: 'blue' },
  field_work: { icon: 'map-pin', tone: 'cyan' },
  info: { icon: 'info', tone: 'slate' },
};

export default function Notifications() {
  const toast = useToast();
  const { refreshUnread, setUnreadCount } = useAppData();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const url = `/notifications${buildQuery({ page, per_page: 20, unread_only: unreadOnly ? 1 : undefined })}`;
  const { data, meta, loading, error, refresh } = useApi(url);
  const notifications = data || [];

  const markRead = async (notification, followLink = false) => {
    if (notification.is_read) {
      if (followLink && notification.url) navigate(notification.url);
      return;
    }

    setBusyId(notification.id);
    try {
      await api.post(`/notifications/${notification.id}/read`);
      setUnreadCount((count) => Math.max(0, count - 1));
      refresh({ silent: true });
      if (followLink && notification.url) navigate(notification.url);
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      const response = await api.post('/notifications/read-all');
      toast.success(response.message || 'All notifications marked as read.');
      setUnreadCount(0);
      refresh();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Approval outcomes, request updates and system alerts for your account."
        actions={
          <>
            <button type="button" className="btn btn--outline" onClick={() => refresh()}>
              <Icon name="refresh" size={16} className={loading ? 'spin' : ''} />
              Refresh
            </button>
            <button type="button" className="btn btn--primary" onClick={markAll} disabled={markingAll}>
              <Icon name="check" size={16} />
              Mark all read
            </button>
          </>
        }
        meta={
          <span className="scope-chip">
            <Icon name="bell" size={13} />
            {meta ? `${meta.total} notification${meta.total === 1 ? '' : 's'}` : 'Loading notifications…'}
          </span>
        }
      />

      <SectionCard title="Your inbox" subtitle="Updates are delivered in real time as approvals are processed" icon="bell" flush>
        <div className="request-toolbar">
          <div className="segmented segmented--tabs" role="tablist" aria-label="Notification filters">
            <button type="button" className={!unreadOnly ? 'is-active' : ''} onClick={() => { setUnreadOnly(false); setPage(1); }}>
              All notifications
            </button>
            <button type="button" className={unreadOnly ? 'is-active' : ''} onClick={() => { setUnreadOnly(true); setPage(1); }}>
              Unread only
            </button>
          </div>
        </div>

        {loading && !data && <TableSkeleton rows={6} columns={3} />}
        {error && !data && <div className="section-pad"><ErrorBlock message={error} onRetry={refresh} /></div>}
        {!loading && !error && notifications.length === 0 && (
          <EmptyState
            icon="bell"
            title={unreadOnly ? 'You are all caught up' : 'No notifications yet'}
            description={unreadOnly ? 'There are no unread notifications in your inbox.' : 'Request updates and system alerts will appear here.'}
          />
        )}

        {notifications.length > 0 && (
          <>
            <ul className="notification-list">
              {notifications.map((notification) => {
                const metaType = TYPE_META[notification.type] || TYPE_META.info;
                return (
                  <li key={notification.id}>
                    <button
                      type="button"
                      className={`notification-item ${notification.is_read ? 'is-read' : 'is-unread'}`.trim()}
                      onClick={() => markRead(notification, true)}
                      disabled={busyId === notification.id}
                    >
                      <span className={`notification-item__icon notification-item__icon--${metaType.tone}`}>
                        <Icon name={metaType.icon} size={20} />
                      </span>
                      <span className="notification-item__body">
                        <span className="notification-item__top">
                          <strong>{notification.title}</strong>
                          {!notification.is_read && <span className="notification-item__dot" />}
                          <time>{relativeTime(notification.created_at)}</time>
                        </span>
                        <p>{notification.message}</p>
                        <span className="notification-item__meta">
                          <Badge tone={metaType.tone}>{notification.type}</Badge>
                          <span>{formatDateTime(notification.created_at)}</span>
                          {notification.url && (
                            <span className="notification-item__link">
                              Open <Icon name="arrow-right" size={12} />
                            </span>
                          )}
                        </span>
                      </span>
                      {!notification.is_read && (
                        <span
                          role="button"
                          tabIndex={0}
                          className="notification-item__mark"
                          title="Mark as read"
                          onClick={(event) => {
                            event.stopPropagation();
                            markRead(notification);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              event.stopPropagation();
                              markRead(notification);
                            }
                          }}
                        >
                          <Icon name="check" size={15} />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </SectionCard>

      <div className="page-footnote">
        <Icon name="bell" size={14} />
        Notification badges refresh automatically every minute. Marking a notification as read is recorded on the server.
      </div>
    </div>
  );
}
