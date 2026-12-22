import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { formatDateTime } from '../utils/format';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

// Full list of the user's notifications (the bell only shows the latest few)
function Notifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications', { params: { limit: 100, unreadOnly } });
      setNotifications(res.data.notifications);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    load();
  }, [load]);

  async function open(n) {
    if (!n.read) await api.patch(`/notifications/${n._id}/read`);
    if (n.link) navigate(n.link);
    else load();
  }

  async function remove(n) {
    try {
      await api.delete(`/notifications/${n._id}`);
      setNotifications((list) => list.filter((x) => x._id !== n._id));
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  async function markAll() {
    await api.patch('/notifications/read-all');
    setAlert({ type: 'success', message: 'All notifications marked as read.' });
    load();
  }

  return (
    <div className="mx-auto" style={{ maxWidth: 800 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h1 className="h3 fw-bold mb-0">Notifications</h1>
        <div className="d-flex gap-2 align-items-center">
          <div className="form-check form-switch mb-0">
            <input className="form-check-input" type="checkbox" role="switch" id="unread-only" checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)} />
            <label className="form-check-label" htmlFor="unread-only">Unread only</label>
          </div>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={markAll}>Mark all as read</button>
        </div>
      </div>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {loading ? (
        <LoadingSpinner />
      ) : notifications.length === 0 ? (
        <div className="card hp-card"><EmptyState icon="bi-bell" title="No notifications" /></div>
      ) : (
        <ul className="list-group hp-card">
          {notifications.map((n) => (
            <li key={n._id} className={`list-group-item d-flex justify-content-between align-items-start gap-2 ${n.read ? '' : 'hp-unread'}`}>
              <button type="button" className="btn btn-link text-start text-decoration-none text-body p-0 flex-grow-1" onClick={() => open(n)}>
                <div className="fw-semibold">
                  {!n.read && <span className="badge bg-primary me-2">New</span>}
                  {n.title}
                </div>
                <div className="text-secondary">{n.message}</div>
                <div className="small text-secondary">{formatDateTime(n.createdAt)}</div>
              </button>
              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => remove(n)} aria-label={`Delete notification: ${n.title}`}>
                <i className="bi bi-x-lg" aria-hidden="true"></i>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default Notifications;
