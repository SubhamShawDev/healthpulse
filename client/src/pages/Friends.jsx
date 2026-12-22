import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { validateEmail } from '../utils/validators';
import { formatDate } from '../utils/format';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';

// Friends & family: send requests, accept them, and choose whether to share workouts
function Friends() {
  const { updateUser } = useAuth();
  const [data, setData] = useState({ friends: [], incoming: [], outgoing: [], shareWorkouts: true });
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [form, setForm] = useState({ email: '', relationship: 'Friend' });
  const [formErrors, setFormErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toRemove, setToRemove] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/connections');
      setData(res.data);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function sendRequest(e) {
    e.preventDefault();
    const emailError = validateEmail(form.email);
    if (emailError) {
      setFormErrors({ email: emailError });
      document.getElementById('friend-email')?.focus();
      return;
    }
    setSending(true);
    setAlert(null);
    try {
      const res = await api.post('/connections', form);
      setAlert({ type: 'success', message: res.data.message });
      setForm({ email: '', relationship: form.relationship });
      setFormErrors({});
      load();
    } catch (error) {
      setFormErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setSending(false);
    }
  }

  async function accept(item) {
    setBusyId(item._id);
    try {
      const res = await api.patch(`/connections/${item._id}/accept`);
      setAlert({ type: 'success', message: res.data.message });
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  // Decline an incoming request, cancel an outgoing one, or remove a friend
  async function remove(item) {
    setBusyId(item._id);
    try {
      const res = await api.delete(`/connections/${item._id}`);
      setAlert({ type: 'success', message: res.data.message });
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusyId(null);
      setToRemove(null);
    }
  }

  async function toggleSharing(e) {
    const shareWorkouts = e.target.checked;
    try {
      const res = await api.put('/profile/sharing', { shareWorkouts });
      setData({ ...data, shareWorkouts: res.data.user.shareWorkouts });
      updateUser(res.data.user);
      setAlert({ type: 'success', message: res.data.message });
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  if (loading) return <LoadingSpinner text="Loading your connections..." />;

  return (
    <>
      <div className="mb-4">
        <h1 className="h3 fw-bold mb-0">Friends &amp; Family</h1>
        <p className="text-secondary mb-0">Share your workouts with people you trust and cheer each other on.</p>
      </div>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <div className="row g-4">
        <div className="col-lg-5">
          {/* Add someone */}
          <div className="card hp-card mb-4">
            <div className="card-body">
              <h2 className="h5 fw-bold">Add a friend or family member</h2>
              <form onSubmit={sendRequest} noValidate>
                <div className="mb-3">
                  <label htmlFor="friend-email" className="form-label fw-medium">Their Healthpulse email</label>
                  <input id="friend-email" type="email" className={`form-control ${formErrors.email ? 'is-invalid' : ''}`}
                    value={form.email} onChange={(e) => { setForm({ ...form, email: e.target.value }); setFormErrors({}); }}
                    aria-invalid={formErrors.email ? 'true' : 'false'} aria-describedby={formErrors.email ? 'friend-email-error' : undefined} />
                  {formErrors.email && <div id="friend-email-error" className="invalid-feedback">{formErrors.email}</div>}
                </div>
                <div className="mb-3">
                  <label htmlFor="friend-relationship" className="form-label fw-medium">Relationship</label>
                  <select id="friend-relationship" className="form-select" value={form.relationship}
                    onChange={(e) => setForm({ ...form, relationship: e.target.value })}>
                    <option value="Friend">Friend</option>
                    <option value="Family">Family</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary w-100" disabled={sending}>
                  {sending && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
                  <i className="bi bi-person-plus me-1" aria-hidden="true"></i>Send request
                </button>
              </form>
            </div>
          </div>

          {/* Privacy */}
          <div className="card hp-card">
            <div className="card-body">
              <h2 className="h5 fw-bold">Privacy</h2>
              <div className="form-check form-switch">
                <input className="form-check-input" type="checkbox" role="switch" id="share-workouts"
                  checked={data.shareWorkouts} onChange={toggleSharing} />
                <label className="form-check-label" htmlFor="share-workouts">Share my workouts with my friends and family</label>
              </div>
              <p className="form-text mb-0">
                When this is on, your connections can see your workouts from the last 30 days (not your notes) and send you encouragement.
              </p>
            </div>
          </div>
        </div>

        <div className="col-lg-7">
          {/* Requests I received */}
          {data.incoming.length > 0 && (
            <div className="card hp-card mb-4 border-start border-4 border-warning">
              <div className="card-body">
                <h2 className="h5 fw-bold">Requests for you ({data.incoming.length})</h2>
                <ul className="list-group list-group-flush">
                  {data.incoming.map((item) => (
                    <li key={item._id} className="list-group-item px-0 d-flex flex-wrap justify-content-between align-items-center gap-2">
                      <div>
                        <div className="fw-semibold">{item.person.name}</div>
                        <div className="small text-secondary">{item.person.email} &middot; wants to connect as {item.relationship.toLowerCase()}</div>
                      </div>
                      <div className="d-flex gap-2">
                        <button type="button" className="btn btn-sm btn-success" disabled={busyId === item._id} onClick={() => accept(item)}>
                          Accept
                        </button>
                        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busyId === item._id} onClick={() => remove(item)}>
                          Decline
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* My connections */}
          <div className="card hp-card mb-4">
            <div className="card-body">
              <h2 className="h5 fw-bold">My connections ({data.friends.length})</h2>
              {data.friends.length === 0 ? (
                <EmptyState icon="bi-people" title="No connections yet" text="Send a request using their email address." />
              ) : (
                <ul className="list-group list-group-flush">
                  {data.friends.map((item) => (
                    <li key={item._id} className="list-group-item px-0 d-flex flex-wrap justify-content-between align-items-center gap-2">
                      <div>
                        <div className="fw-semibold">
                          {item.person.name}
                          <span className="badge bg-primary-subtle text-primary ms-2">{item.relationship}</span>
                        </div>
                        <div className="small text-secondary">Connected since {formatDate(item.since)}</div>
                      </div>
                      <div className="d-flex gap-2">
                        <Link to={`/friends/${item.person._id}`} className="btn btn-sm btn-outline-primary">
                          <i className="bi bi-graph-up me-1" aria-hidden="true"></i>View activity
                        </Link>
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToRemove(item)}
                          aria-label={`Remove ${item.person.name}`}>
                          <i className="bi bi-person-x" aria-hidden="true"></i>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Requests I sent */}
          {data.outgoing.length > 0 && (
            <div className="card hp-card">
              <div className="card-body">
                <h2 className="h5 fw-bold">Waiting for a reply ({data.outgoing.length})</h2>
                <ul className="list-group list-group-flush">
                  {data.outgoing.map((item) => (
                    <li key={item._id} className="list-group-item px-0 d-flex justify-content-between align-items-center gap-2">
                      <div>
                        <div className="fw-semibold">{item.person.name}</div>
                        <div className="small text-secondary">{item.person.email}</div>
                      </div>
                      <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busyId === item._id} onClick={() => remove(item)}>
                        Cancel request
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        show={Boolean(toRemove)}
        title="Remove connection"
        message={toRemove && `Remove ${toRemove.person.name} from your connections? You will no longer see each other's workouts.`}
        confirmText="Remove"
        busy={Boolean(busyId)}
        onConfirm={() => remove(toRemove)}
        onCancel={() => setToRemove(null)}
      />
    </>
  );
}

export default Friends;
