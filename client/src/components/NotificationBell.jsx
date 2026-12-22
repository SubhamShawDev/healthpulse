import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { formatDateTime } from '../utils/format';

const TYPE_ICONS = {
  vital_alert: 'bi-exclamation-triangle-fill text-danger',
  reminder: 'bi-alarm-fill text-primary',
  friend_request: 'bi-person-plus-fill text-primary',
  friend_accepted: 'bi-people-fill text-success',
  cheer: 'bi-hand-thumbs-up-fill text-warning',
  appointment: 'bi-calendar2-check-fill text-primary',
  message: 'bi-chat-dots-fill text-primary',
  record_share: 'bi-folder-symlink-fill text-primary',
  recommendation: 'bi-lightbulb-fill text-warning',
  forum: 'bi-chat-square-text-fill text-primary',
  badge: 'bi-award-fill text-warning',
  system: 'bi-info-circle-fill text-secondary',
};

// Bell icon in the navbar with the unread count and the latest notifications.
// New notifications arrive instantly through Socket.io and appear as a toast.
function NotificationBell() {
  const socket = useSocket();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/notifications', { params: { limit: 8 } });
      setNotifications(res.data.notifications);
      setUnread(res.data.unreadCount);
    } catch {
      // the bell is not critical - ignore errors here
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    function handleNew(notification) {
      setNotifications((list) => [notification, ...list].slice(0, 8));
      setUnread((count) => count + 1);
      setToast(notification);
    }
    socket.on('notification', handleNew);
    return () => socket.off('notification', handleNew);
  }, [socket]);

  // Hide the toast after 6 seconds
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function openNotification(n) {
    if (!n.read) {
      try {
        await api.patch(`/notifications/${n._id}/read`);
        setNotifications((list) => list.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
        setUnread((count) => Math.max(count - 1, 0));
      } catch {
        // ignore
      }
    }
    setToast(null);
    if (n.link) navigate(n.link);
  }

  async function markAll() {
    await api.patch('/notifications/read-all');
    setNotifications((list) => list.map((x) => ({ ...x, read: true })));
    setUnread(0);
  }

  return (
    <>
      <div className="nav-item dropdown">
        <button className="nav-link btn btn-link position-relative px-2" type="button" data-bs-toggle="dropdown"
          aria-expanded="false" aria-label={`Notifications, ${unread} unread`} onClick={load}>
          <i className="bi bi-bell fs-5" aria-hidden="true"></i>
          {unread > 0 && (
            <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" aria-hidden="true">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>
        <div className="dropdown-menu dropdown-menu-end p-0 hp-notification-menu">
          <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button type="button" className="btn btn-link btn-sm p-0" onClick={markAll}>Mark all as read</button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-secondary small px-3 py-3 mb-0">You have no notifications.</p>
          ) : (
            <ul className="list-unstyled mb-0">
              {notifications.map((n) => (
                <li key={n._id}>
                  <button type="button" className={`dropdown-item text-wrap py-2 ${n.read ? '' : 'hp-unread'}`} onClick={() => openNotification(n)}>
                    <div className="d-flex gap-2">
                      <i className={`bi ${TYPE_ICONS[n.type] || TYPE_ICONS.system} mt-1`} aria-hidden="true"></i>
                      <div>
                        <div className="fw-semibold small">{n.title}{!n.read && <span className="visually-hidden"> (unread)</span>}</div>
                        <div className="small text-secondary">{n.message}</div>
                        <div className="small text-secondary">{formatDateTime(n.createdAt)}</div>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-top text-center py-2">
            <Link to="/notifications" className="small">See all notifications</Link>
          </div>
        </div>
      </div>

      {/* Live toast for a notification that has just arrived */}
      {toast && (
        <div className="toast-container position-fixed bottom-0 end-0 p-3" style={{ zIndex: 1100 }}>
          <div className="toast show" role="status" aria-live="polite">
            <div className="toast-header">
              <i className={`bi ${TYPE_ICONS[toast.type] || TYPE_ICONS.system} me-2`} aria-hidden="true"></i>
              <strong className="me-auto">{toast.title}</strong>
              <button type="button" className="btn-close" aria-label="Close" onClick={() => setToast(null)}></button>
            </div>
            <div className="toast-body">
              {toast.message}
              {toast.link && (
                <div className="mt-2">
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => openNotification(toast)}>Open</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default NotificationBell;
