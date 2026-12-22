import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';

export const CATEGORY_ICONS = {
  Nutrition: 'bi-egg-fried',
  Exercise: 'bi-bicycle',
  Vitals: 'bi-heart-pulse',
  Lifestyle: 'bi-moon-stars',
};
export const PRIORITY_STYLES = {
  high: { label: 'High priority', badge: 'bg-danger' },
  medium: { label: 'Medium priority', badge: 'bg-warning text-dark' },
  low: { label: 'Low priority', badge: 'bg-secondary' },
};
const STATUS_TABS = [
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'ignored', label: 'Ignored' },
];

// Explains what the user agrees to and asks for explicit consent (Story 4 "Won't have")
function ConsentCard({ onConsent, busy }) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="card hp-card mx-auto" style={{ maxWidth: 720 }}>
      <div className="card-body p-4">
        <h2 className="h4 fw-bold"><i className="bi bi-shield-check text-primary me-2" aria-hidden="true"></i>Your consent is needed</h2>
        <p>
          Healthpulse can create personalised health recommendations using your profile (age, height, weight, medical
          conditions), your workouts, goals and vital signs.
        </p>
        <ul>
          <li>Recommendations are general wellbeing tips. They are <strong>not medical advice</strong> and do not replace your doctor.</li>
          <li>Your medical conditions are taken into account so that tips never conflict with them.</li>
          <li>Your data stays in Healthpulse and is not sent to any other service.</li>
          <li>You can withdraw consent at any time; your recommendations will then be deleted.</li>
        </ul>
        <div className="form-check mb-3">
          <input className="form-check-input" type="checkbox" id="consent-check" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <label className="form-check-label" htmlFor="consent-check">
            I understand and agree that Healthpulse uses my health data to create personalised recommendations.
          </label>
        </div>
        <button type="button" className="btn btn-primary" disabled={!checked || busy} onClick={onConsent}>
          {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
          Turn on recommendations
        </button>
      </div>
    </div>
  );
}

// One recommendation card with its steps and action buttons
export function RecommendationCard({ rec, onStatus, compact = false }) {
  return (
    <div className={`card hp-card h-100 hp-rec-${rec.priority}`}>
      <div className="card-body d-flex flex-column">
        <div className="d-flex flex-wrap gap-2 mb-2">
          <span className="badge bg-light text-dark border">
            <i className={`bi ${CATEGORY_ICONS[rec.category]} me-1`} aria-hidden="true"></i>{rec.category}
          </span>
          <span className={`badge ${PRIORITY_STYLES[rec.priority].badge}`}>{PRIORITY_STYLES[rec.priority].label}</span>
        </div>
        <h3 className="h6 fw-bold">{rec.title}</h3>
        <p className="small mb-2">{rec.description}</p>
        {!compact && (
          <>
            <p className="small text-secondary mb-2"><i className="bi bi-info-circle me-1" aria-hidden="true"></i>{rec.reason}</p>
            <p className="small fw-semibold mb-1">What you can do:</p>
            <ol className="small ps-3 mb-3">
              {rec.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </>
        )}
        <div className="mt-auto d-flex flex-wrap gap-2">
          {rec.link && (
            <Link to={rec.link} className="btn btn-sm btn-outline-primary">
              {rec.linkLabel || 'Learn more'} <i className="bi bi-arrow-right" aria-hidden="true"></i>
            </Link>
          )}
          {rec.status === 'active' ? (
            <>
              <button type="button" className="btn btn-sm btn-success" onClick={() => onStatus(rec, 'completed')}>
                <i className="bi bi-check2 me-1" aria-hidden="true"></i>Mark completed
              </button>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onStatus(rec, 'ignored')}>
                Ignore
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onStatus(rec, 'active')}>
              <i className="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Restore
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Recommendations() {
  const { user, updateUser } = useAuth();
  const [recs, setRecs] = useState([]);
  const [counts, setCounts] = useState(null);
  const [status, setStatus] = useState('active');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  const load = useCallback(async () => {
    if (!user.adviceConsent) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/recommendations', { params: { status, category, priority } });
      setRecs(res.data.recommendations);
      setCounts(res.data.counts);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [user.adviceConsent, status, category, priority]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeConsent(value) {
    setBusy(true);
    try {
      const res = await api.put('/recommendations/consent', { adviceConsent: value });
      updateUser(res.data.user);
      setAlert({ type: 'success', message: res.data.message });
      setConfirmWithdraw(false);
      if (!value) {
        setRecs([]);
        setCounts(null);
      }
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(rec, newStatus) {
    try {
      const res = await api.patch(`/recommendations/${rec._id}/status`, { status: newStatus });
      setAlert({ type: 'success', message: res.data.message });
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Health recommendations</h1>
          <p className="text-secondary mb-0">Personalised tips based on your profile, workouts and vital signs.</p>
        </div>
        {user.adviceConsent && (
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-primary" onClick={load} disabled={loading}>
              <i className="bi bi-arrow-clockwise me-1" aria-hidden="true"></i>Refresh
            </button>
            <button type="button" className="btn btn-outline-danger" onClick={() => setConfirmWithdraw(true)}>Withdraw consent</button>
          </div>
        )}
      </div>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {!user.adviceConsent ? (
        <ConsentCard onConsent={() => changeConsent(true)} busy={busy} />
      ) : (
        <>
          <ul className="nav nav-pills mb-3" role="tablist">
            {STATUS_TABS.map((tab) => (
              <li className="nav-item" key={tab.key} role="presentation">
                <button type="button" role="tab" aria-selected={status === tab.key}
                  className={`nav-link ${status === tab.key ? 'active' : ''}`} onClick={() => setStatus(tab.key)}>
                  {tab.label} {counts && <span className="badge bg-light text-dark ms-1">{counts[tab.key]}</span>}
                </button>
              </li>
            ))}
          </ul>

          <div className="row g-2 mb-4" style={{ maxWidth: 560 }}>
            <div className="col-sm-6">
              <label htmlFor="rec-category" className="form-label small mb-1">Category</label>
              <select id="rec-category" className="form-select form-select-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {Object.keys(CATEGORY_ICONS).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="col-sm-6">
              <label htmlFor="rec-priority" className="form-label small mb-1">Priority</label>
              <select id="rec-priority" className="form-select form-select-sm" value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="">All priorities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : recs.length === 0 ? (
            <div className="card hp-card">
              <EmptyState icon="bi-lightbulb" title={`No ${status} recommendations`}
                text={status === 'active' ? 'Great job! Keep logging workouts and vitals to get new tips.' : 'Nothing here yet.'} />
            </div>
          ) : (
            <div className="row g-3">
              {recs.map((rec) => (
                <div className="col-md-6 col-xl-4" key={rec._id}>
                  <RecommendationCard rec={rec} onStatus={changeStatus} />
                </div>
              ))}
            </div>
          )}
          <p className="small text-secondary mt-4 mb-0">
            <i className="bi bi-info-circle me-1" aria-hidden="true"></i>
            These recommendations are general wellbeing tips, not medical advice. Always follow your doctor&apos;s guidance.
          </p>
        </>
      )}

      <ConfirmModal show={confirmWithdraw} title="Withdraw consent"
        message="Your recommendations will be deleted and no new ones will be created. You can turn them on again later."
        confirmText="Withdraw" confirmVariant="danger" onConfirm={() => changeConsent(false)} onCancel={() => setConfirmWithdraw(false)} busy={busy} />
    </div>
  );
}

export default Recommendations;
