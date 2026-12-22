import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/axios';
import { formatDate, formatDuration, formatNumber } from '../utils/format';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import GoalFormModal from '../components/GoalFormModal';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' },
  { value: 'expired', label: 'Expired' },
];

const STATUS_STYLE = {
  active: { badge: 'bg-primary', bar: 'bg-primary', label: 'Active' },
  upcoming: { badge: 'bg-secondary', bar: 'bg-secondary', label: 'Upcoming' },
  completed: { badge: 'bg-success', bar: 'bg-success', label: 'Completed' },
  expired: { badge: 'bg-danger', bar: 'bg-danger', label: 'Expired' },
};

// "12.5 km" or "1 h 30 min"
function amount(goal, value) {
  return goal.targetType === 'distance' ? `${formatNumber(value, 2)} km` : formatDuration(value);
}

function Goals() {
  const [goals, setGoals] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadGoals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/goals', { params: status ? { status } : {} });
      setGoals(res.data.goals);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  function handleSaved(message) {
    setFormOpen(false);
    setAlert({ type: 'success', message });
    loadGoals();
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      const res = await api.delete(`/goals/${toDelete._id}`);
      setAlert({ type: 'success', message: res.data.message });
      loadGoals();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-0">My Goals</h1>
          <p className="text-secondary mb-0">Set a distance or time target and track it automatically.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { setEditing(null); setFormOpen(true); }}>
          <i className="bi bi-plus-lg me-1" aria-hidden="true"></i>New goal
        </button>
      </div>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <ul className="nav nav-pills mb-4 gap-1" aria-label="Filter goals by status">
        {STATUS_TABS.map((tab) => (
          <li className="nav-item" key={tab.value}>
            <button type="button" className={`nav-link ${status === tab.value ? 'active' : ''}`}
              aria-pressed={status === tab.value} onClick={() => setStatus(tab.value)}>
              {tab.label}
            </button>
          </li>
        ))}
      </ul>

      {loading ? (
        <LoadingSpinner text="Loading goals..." />
      ) : goals.length === 0 ? (
        <div className="card hp-card">
          <EmptyState icon="bi-bullseye" title={status ? `No ${status} goals` : 'You have no goals yet'}
            text="Goals help you stay motivated. Try something like 'Run 20 km this week'.">
            <button type="button" className="btn btn-primary" onClick={() => { setEditing(null); setFormOpen(true); }}>
              Create a goal
            </button>
          </EmptyState>
        </div>
      ) : (
        <div className="row g-4">
          {goals.map((goal) => {
            const style = STATUS_STYLE[goal.progress.status];
            return (
              <div className="col-md-6 col-xl-4" key={goal._id}>
                <article className="card hp-card h-100" aria-labelledby={`goal-${goal._id}`}>
                  <div className="card-body d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <h2 className="h6 fw-bold mb-0" id={`goal-${goal._id}`}>{goal.title}</h2>
                      <span className={`badge ${style.badge}`}>{style.label}</span>
                    </div>
                    <p className="small text-secondary mb-3">
                      {goal.activityType === 'Any' ? 'Any activity' : goal.activityType} &middot; {formatDate(goal.startDate)} to {formatDate(goal.endDate)}
                    </p>

                    <div className="d-flex justify-content-between small mb-1">
                      <span>{amount(goal, goal.progress.achieved)} of {amount(goal, goal.targetValue)}</span>
                      <span className="fw-semibold">{goal.progress.percent}%</span>
                    </div>
                    <div className="progress mb-3" role="progressbar" aria-label={`${goal.title} progress`}
                      aria-valuenow={goal.progress.percent} aria-valuemin="0" aria-valuemax="100" style={{ height: 10 }}>
                      <div className={`progress-bar ${style.bar}`} style={{ width: `${goal.progress.percent}%` }}></div>
                    </div>

                    <p className="small mb-3">
                      {goal.progress.status === 'completed' && <><i className="bi bi-trophy-fill text-warning me-1" aria-hidden="true"></i>Goal reached - well done!</>}
                      {goal.progress.status === 'active' && `${amount(goal, goal.progress.remaining)} to go, ${goal.progress.daysLeft} day(s) left.`}
                      {goal.progress.status === 'upcoming' && `Starts on ${formatDate(goal.startDate)}.`}
                      {goal.progress.status === 'expired' && `Ended ${amount(goal, goal.progress.remaining)} short of the target.`}
                      <span className="d-block text-secondary">Based on {goal.progress.workoutsCounted} workout(s).</span>
                    </p>

                    <div className="mt-auto d-flex gap-2">
                      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => { setEditing(goal); setFormOpen(true); }}
                        disabled={goal.progress.status === 'expired'} aria-label={`Edit ${goal.title}`}>
                        <i className="bi bi-pencil me-1" aria-hidden="true"></i>Edit
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(goal)} aria-label={`Delete ${goal.title}`}>
                        <i className="bi bi-trash me-1" aria-hidden="true"></i>Delete
                      </button>
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}

      <GoalFormModal show={formOpen} goal={editing} onClose={() => setFormOpen(false)} onSaved={handleSaved} />
      <ConfirmModal
        show={Boolean(toDelete)}
        title="Delete goal"
        message={toDelete && `Delete the goal "${toDelete.title}"? Your workouts are not affected.`}
        confirmText="Delete goal"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}

export default Goals;
