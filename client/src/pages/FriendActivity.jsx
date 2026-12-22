import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { ACTIVITIES } from '../utils/fitness';
import { formatDate, formatDuration, formatNumber } from '../utils/format';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import StatCard from '../components/StatCard';
import EmptyState from '../components/EmptyState';
import FormModal from '../components/FormModal';

const QUICK_MESSAGES = ['Great job!', 'Keep it up!', 'So proud of you!', 'You are on fire!'];

// Shows a friend's shared workouts and lets you send them encouragement
function FriendActivity() {
  const { friendId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [alert, setAlert] = useState(null);
  const [cheering, setCheering] = useState(null); // the workout being cheered
  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/connections/friends/${friendId}/activity`);
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [friendId]);

  useEffect(() => {
    load();
  }, [load]);

  async function sendCheer(e) {
    e.preventDefault();
    const text = message.trim();
    if (!text) return setMessageError('Please write a message.');
    if (text.length > 200) return setMessageError('Messages must be 200 characters or fewer.');
    setSending(true);
    try {
      const res = await api.post(`/workouts/${cheering._id}/cheers`, { message: text });
      setAlert({ type: 'success', message: res.data.message });
      setCheering(null);
      load();
    } catch (err) {
      setMessageError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  if (loading) return <LoadingSpinner text="Loading activity..." />;
  if (error) {
    return (
      <>
        <AlertMessage type="warning" message={error} />
        <Link to="/friends" className="btn btn-outline-primary">Back to Friends &amp; Family</Link>
      </>
    );
  }

  const { friend, last7Days, last30Days, recentWorkouts } = data;

  return (
    <>
      <Link to="/friends" className="d-inline-block mb-3">
        <i className="bi bi-arrow-left me-1" aria-hidden="true"></i>Back to Friends &amp; Family
      </Link>
      <h1 className="h3 fw-bold mb-1">{friend.name}&apos;s activity</h1>
      <p className="text-secondary mb-4">Your {friend.relationship.toLowerCase()} &middot; shared workouts from the last 30 days</p>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <h2 className="h6 text-uppercase text-secondary">Last 7 days</h2>
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><StatCard icon="bi-lightning" label="Workouts" value={last7Days.workouts} /></div>
        <div className="col-6 col-lg-3"><StatCard icon="bi-stopwatch" label="Active time" value={formatDuration(last7Days.minutes)} /></div>
        <div className="col-6 col-lg-3"><StatCard icon="bi-signpost-2" label="Distance" value={formatNumber(last7Days.distanceKm, 2)} unit="km" /></div>
        <div className="col-6 col-lg-3"><StatCard icon="bi-fire" label="Calories" value={formatNumber(last7Days.calories)} unit="kcal" variant="accent" /></div>
      </div>
      <p className="small text-secondary mb-4">
        Last 30 days: {last30Days.workouts} workouts, {formatDuration(last30Days.minutes)}, {formatNumber(last30Days.calories)} kcal.
      </p>

      <div className="card hp-card">
        <div className="card-body">
          <h2 className="h5 fw-bold">Recent workouts</h2>
          {recentWorkouts.length === 0 ? (
            <EmptyState icon="bi-activity" title={`${friend.name} has not logged any workouts recently.`} />
          ) : (
            <ul className="list-group list-group-flush">
              {recentWorkouts.map((w) => (
                <li key={w._id} className="list-group-item px-0">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                    <div>
                      <i className={`bi ${ACTIVITIES[w.activityType].icon} text-primary me-2`} aria-hidden="true"></i>
                      <span className="fw-semibold">{w.activityType}</span>
                      <span className="text-secondary small ms-2">
                        {formatDate(w.date)} &middot; {formatDuration(w.durationMinutes)}
                        {w.distanceKm ? ` · ${w.distanceKm} km` : ''} &middot; {w.caloriesBurned} kcal
                      </span>
                    </div>
                    <button type="button" className="btn btn-sm btn-outline-warning"
                      onClick={() => { setCheering(w); setMessage(''); setMessageError(''); }}>
                      <i className="bi bi-hand-thumbs-up me-1" aria-hidden="true"></i>Cheer
                    </button>
                  </div>
                  {w.cheers.length > 0 && (
                    <ul className="list-unstyled small text-secondary mt-2 mb-0 ms-4">
                      {w.cheers.map((c) => (
                        <li key={c._id}><strong>{c.user?.name || 'Friend'}:</strong> {c.message}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <FormModal show={Boolean(cheering)} title={`Encourage ${friend.name}`} onClose={() => setCheering(null)}>
        <form onSubmit={sendCheer} noValidate>
          <div className="modal-body">
            <p className="small text-secondary">
              On their {cheering?.activityType.toLowerCase()} from {cheering && formatDate(cheering.date)}
            </p>
            <div className="d-flex flex-wrap gap-2 mb-3" aria-label="Quick messages">
              {QUICK_MESSAGES.map((q) => (
                <button key={q} type="button" className="btn btn-sm btn-outline-primary" onClick={() => { setMessage(q); setMessageError(''); }}>
                  {q}
                </button>
              ))}
            </div>
            <label htmlFor="cheer-message" className="form-label fw-medium">Your message</label>
            <textarea id="cheer-message" className={`form-control ${messageError ? 'is-invalid' : ''}`} rows="3" maxLength={200}
              value={message} onChange={(e) => { setMessage(e.target.value); setMessageError(''); }}
              aria-describedby="cheer-message-help cheer-message-error" />
            <div id="cheer-message-help" className="form-text">{message.length}/200 characters</div>
            <div id="cheer-message-error" className="invalid-feedback">{messageError}</div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={() => setCheering(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={sending}>
              {sending && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
              Send
            </button>
          </div>
        </form>
      </FormModal>
    </>
  );
}

export default FriendActivity;
