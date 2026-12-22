import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { ACTIVITIES, ACTIVITY_TYPES, INTENSITIES } from '../utils/fitness';
import { todayString, addDays, formatDate, formatDateTime, formatDuration, formatNumber } from '../utils/format';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import StatCard from '../components/StatCard';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import WorkoutFormModal from '../components/WorkoutFormModal';
import DailyActivityChart from '../components/charts/DailyActivityChart';
import ActivityBreakdownChart from '../components/charts/ActivityBreakdownChart';

const INTENSITY_BADGES = { Low: 'bg-info-subtle text-info-emphasis', Moderate: 'bg-warning-subtle text-warning-emphasis', High: 'bg-danger-subtle text-danger-emphasis' };

function defaultFilters() {
  const today = todayString();
  return { type: '', intensity: '', from: addDays(today, -29), to: today };
}

// Speed for distance activities, e.g. "10.0 km/h"
function speedText(workout) {
  if (!workout.distanceKm) return '-';
  return `${(workout.distanceKm / (workout.durationMinutes / 60)).toFixed(1)} km/h`;
}

function Fitness() {
  const [filters, setFilters] = useState(defaultFilters); // what is typed in the filter form
  const [applied, setApplied] = useState(defaultFilters); // what was last applied
  const [filterErrors, setFilterErrors] = useState({});
  const [sort, setSort] = useState('date_desc');
  const [page, setPage] = useState(1);
  const [view, setView] = useState('table');

  const [stats, setStats] = useState(null);
  const [workouts, setWorkouts] = useState([]);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Loads both the summary/charts and the current page of the history table
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { ...applied };
      const [statsRes, listRes] = await Promise.all([
        api.get('/workouts/stats', { params }),
        api.get('/workouts', { params: { ...params, sort, page, limit: 10 } }),
      ]);
      setStats(statsRes.data);
      setWorkouts(listRes.data.workouts);
      setPages(listRes.data.pages);
      setTotal(listRes.data.total);
    } catch (error) {
      setFilterErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [applied, sort, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleFilterChange(e) {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setFilterErrors({ ...filterErrors, [e.target.name]: undefined });
  }

  function applyFilters(e) {
    e.preventDefault();
    const errors = {};
    if (!filters.from) errors.from = 'Choose a start date.';
    if (!filters.to) errors.to = 'Choose an end date.';
    if (filters.from && filters.to && filters.from > filters.to) errors.to = 'The "to" date must be on or after the "from" date.';
    if (Object.keys(errors).length > 0) {
      setFilterErrors(errors);
      return;
    }
    setAlert(null);
    setPage(1);
    setApplied({ ...filters });
  }

  function quickRange(days) {
    const today = todayString();
    const next = { ...filters, from: addDays(today, -(days - 1)), to: today };
    setFilters(next);
    setFilterErrors({});
    setPage(1);
    setApplied(next);
  }

  function resetFilters() {
    const next = defaultFilters();
    setFilters(next);
    setFilterErrors({});
    setPage(1);
    setApplied(next);
  }

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(workout) {
    setEditing(workout);
    setFormOpen(true);
  }

  function handleSaved(message) {
    setFormOpen(false);
    setAlert({ type: 'success', message });
    loadData();
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      const res = await api.delete(`/workouts/${toDelete._id}`);
      setAlert({ type: 'success', message: res.data.message });
      // If we deleted the last item on this page, go back one page
      if (workouts.length === 1 && page > 1) setPage(page - 1);
      else loadData();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  const totals = stats?.totals;

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-0">Fitness Tracker</h1>
          <p className="text-secondary mb-0">Log your workouts and follow your progress.</p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/goals" className="btn btn-outline-primary">
            <i className="bi bi-bullseye me-1" aria-hidden="true"></i>My goals
          </Link>
          <button type="button" className="btn btn-primary" onClick={openNew}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true"></i>Log workout
          </button>
        </div>
      </div>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {/* ---------- Filters ---------- */}
      <div className="card hp-card mb-4">
        <div className="card-body">
          <form className="row g-2 align-items-end" onSubmit={applyFilters} noValidate aria-label="Filter workouts">
            <div className="col-6 col-md-3 col-lg-2">
              <label htmlFor="filter-type" className="form-label small fw-medium">Activity</label>
              <select id="filter-type" name="type" className="form-select" value={filters.type} onChange={handleFilterChange}>
                <option value="">All activities</option>
                {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="col-6 col-md-3 col-lg-2">
              <label htmlFor="filter-intensity" className="form-label small fw-medium">Intensity</label>
              <select id="filter-intensity" name="intensity" className="form-select" value={filters.intensity} onChange={handleFilterChange}>
                <option value="">Any</option>
                {INTENSITIES.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
            <div className="col-6 col-md-3 col-lg-2">
              <label htmlFor="filter-from" className="form-label small fw-medium">From</label>
              <input id="filter-from" name="from" type="date" max={todayString()}
                className={`form-control ${filterErrors.from ? 'is-invalid' : ''}`} value={filters.from} onChange={handleFilterChange}
                aria-describedby={filterErrors.from ? 'filter-from-error' : undefined} />
              {filterErrors.from && <div id="filter-from-error" className="invalid-feedback">{filterErrors.from}</div>}
            </div>
            <div className="col-6 col-md-3 col-lg-2">
              <label htmlFor="filter-to" className="form-label small fw-medium">To</label>
              <input id="filter-to" name="to" type="date" max={todayString()}
                className={`form-control ${filterErrors.to ? 'is-invalid' : ''}`} value={filters.to} onChange={handleFilterChange}
                aria-describedby={filterErrors.to ? 'filter-to-error' : undefined} />
              {filterErrors.to && <div id="filter-to-error" className="invalid-feedback">{filterErrors.to}</div>}
            </div>
            <div className="col-12 col-lg-4 d-flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary">
                <i className="bi bi-funnel me-1" aria-hidden="true"></i>Apply
              </button>
              <button type="button" className="btn btn-outline-secondary" onClick={resetFilters}>Reset</button>
              <div className="btn-group" role="group" aria-label="Quick date ranges">
                <button type="button" className="btn btn-outline-primary" onClick={() => quickRange(7)}>7d</button>
                <button type="button" className="btn btn-outline-primary" onClick={() => quickRange(30)}>30d</button>
                <button type="button" className="btn btn-outline-primary" onClick={() => quickRange(90)}>90d</button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {loading && !stats ? (
        <LoadingSpinner text="Loading your workouts..." />
      ) : stats && (
        <>
          {/* ---------- Summary ---------- */}
          <p className="text-secondary small mb-2" aria-live="polite">
            Showing {formatDate(stats.range.from)} to {formatDate(stats.range.to)}
            {applied.type && `, ${applied.type}`}
            {applied.intensity && `, ${applied.intensity} intensity`}
          </p>
          <div className="row g-3 mb-4">
            <div className="col-6 col-lg-3">
              <StatCard icon="bi-lightning" label="Workouts" value={totals.workouts} />
            </div>
            <div className="col-6 col-lg-3">
              <StatCard icon="bi-stopwatch" label="Active time" value={formatDuration(totals.minutes)} />
            </div>
            <div className="col-6 col-lg-3">
              <StatCard icon="bi-signpost-2" label="Distance" value={formatNumber(totals.distanceKm, 2)} unit="km" />
            </div>
            <div className="col-6 col-lg-3">
              <StatCard icon="bi-fire" label="Calories burned" value={formatNumber(totals.calories)} unit="kcal" variant="accent" />
            </div>
          </div>

          <div className="row g-4">
            <div className="col-lg-8">
              <div className="card hp-card">
                <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
                  <h2 className="h5 fw-bold mb-0">Workout history</h2>
                  <div className="d-flex flex-wrap gap-2">
                    {view === 'table' && (
                      <>
                        <label htmlFor="sort-workouts" className="visually-hidden">Sort workouts</label>
                        <select id="sort-workouts" className="form-select form-select-sm w-auto" value={sort}
                          onChange={(e) => { setSort(e.target.value); setPage(1); }}>
                          <option value="date_desc">Newest first</option>
                          <option value="date_asc">Oldest first</option>
                          <option value="calories_desc">Most calories</option>
                          <option value="duration_desc">Longest</option>
                        </select>
                      </>
                    )}
                    <div className="btn-group btn-group-sm" role="group" aria-label="Choose how to view your history">
                      <button type="button" className={`btn ${view === 'table' ? 'btn-primary' : 'btn-outline-primary'}`}
                        aria-pressed={view === 'table'} onClick={() => setView('table')}>
                        <i className="bi bi-table me-1" aria-hidden="true"></i>Table
                      </button>
                      <button type="button" className={`btn ${view === 'graph' ? 'btn-primary' : 'btn-outline-primary'}`}
                        aria-pressed={view === 'graph'} onClick={() => setView('graph')}>
                        <i className="bi bi-bar-chart me-1" aria-hidden="true"></i>Graph
                      </button>
                    </div>
                  </div>
                </div>

                {total === 0 ? (
                  <EmptyState icon="bi-activity" title="No workouts found" text="Log a workout or change the filters to see your history.">
                    <button type="button" className="btn btn-primary" onClick={openNew}>Log your first workout</button>
                  </EmptyState>
                ) : view === 'table' ? (
                  <>
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0">
                        <caption className="px-3">{total} workout(s) in this period</caption>
                        <thead className="table-light">
                          <tr>
                            <th scope="col">Date</th>
                            <th scope="col">Activity</th>
                            <th scope="col">Duration</th>
                            <th scope="col">Distance</th>
                            <th scope="col">Speed</th>
                            <th scope="col">Intensity</th>
                            <th scope="col">Calories</th>
                            <th scope="col" className="text-end">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {workouts.map((w) => (
                            <tr key={w._id}>
                              <td className="text-nowrap">{formatDate(w.date)}</td>
                              <td className="text-nowrap">
                                <i className={`bi ${ACTIVITIES[w.activityType].icon} text-primary me-1`} aria-hidden="true"></i>
                                {w.activityType}
                                {w.cheers.length > 0 && (
                                  <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis ms-2"
                                    title={w.cheers.map((c) => `${c.user?.name || 'Friend'}: ${c.message}`).join('\n')}>
                                    <i className="bi bi-hand-thumbs-up-fill me-1" aria-hidden="true"></i>
                                    {w.cheers.length}<span className="visually-hidden"> cheers</span>
                                  </span>
                                )}
                                {w.notes && <div className="small text-secondary text-truncate" style={{ maxWidth: 180 }}>{w.notes}</div>}
                              </td>
                              <td className="text-nowrap">{formatDuration(w.durationMinutes)}</td>
                              <td className="text-nowrap">{w.distanceKm ? `${w.distanceKm} km` : '-'}</td>
                              <td className="text-nowrap">{speedText(w)}</td>
                              <td><span className={`badge ${INTENSITY_BADGES[w.intensity]}`}>{w.intensity}</span></td>
                              <td className="text-nowrap fw-semibold">{w.caloriesBurned} kcal</td>
                              <td className="text-end text-nowrap">
                                <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => openEdit(w)}
                                  aria-label={`Edit ${w.activityType} on ${formatDate(w.date)}`}>
                                  <i className="bi bi-pencil" aria-hidden="true"></i>
                                </button>
                                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(w)}
                                  aria-label={`Delete ${w.activityType} on ${formatDate(w.date)}`}>
                                  <i className="bi bi-trash" aria-hidden="true"></i>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="p-3">
                      <Pagination page={page} pages={pages} onChange={setPage} label="Workout history pages" />
                    </div>
                  </>
                ) : (
                  <div className="card-body">
                    <h3 className="h6 fw-bold">Calories and active minutes per day</h3>
                    <DailyActivityChart daily={stats.daily} />
                  </div>
                )}
              </div>
            </div>

            <div className="col-lg-4">
              <div className="card hp-card mb-4">
                <div className="card-body">
                  <h2 className="h5 fw-bold">Activity breakdown</h2>
                  {stats.byActivity.length === 0 ? (
                    <p className="text-secondary mb-0">No workouts in this period.</p>
                  ) : (
                    <>
                      <ActivityBreakdownChart byActivity={stats.byActivity} />
                      <ul className="list-group list-group-flush mt-3">
                        {stats.byActivity.map((a) => (
                          <li key={a.activityType} className="list-group-item d-flex justify-content-between px-0">
                            <span>{a.activityType} <span className="text-secondary small">({a.count})</span></span>
                            <span className="text-secondary small">{formatDuration(a.minutes)} &middot; {a.calories} kcal</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </div>

              <div className="card hp-card">
                <div className="card-body">
                  <h2 className="h5 fw-bold">
                    <i className="bi bi-hand-thumbs-up text-warning me-2" aria-hidden="true"></i>Encouragement
                  </h2>
                  {stats.recentCheers.length === 0 ? (
                    <p className="text-secondary mb-0">
                      Messages from your friends and family will appear here. <Link to="/friends">Connect with them</Link>.
                    </p>
                  ) : (
                    <ul className="list-unstyled mb-0">
                      {stats.recentCheers.map((c) => (
                        <li key={c._id} className="border-start border-3 border-warning ps-3 mb-3">
                          <div className="fw-semibold">{c.from}</div>
                          <div>&ldquo;{c.message}&rdquo;</div>
                          <div className="small text-secondary">
                            On your {c.workout.activityType.toLowerCase()} ({formatDate(c.workout.date)}) &middot; {formatDateTime(c.createdAt)}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <WorkoutFormModal show={formOpen} workout={editing} onClose={() => setFormOpen(false)} onSaved={handleSaved} />

      <ConfirmModal
        show={Boolean(toDelete)}
        title="Delete workout"
        message={toDelete && `Delete your ${toDelete.activityType.toLowerCase()} workout from ${formatDate(toDelete.date)}? This cannot be undone.`}
        confirmText="Delete workout"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}

export default Fitness;
