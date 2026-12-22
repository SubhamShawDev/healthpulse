import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import FormModal from '../components/FormModal';
import DailyActivityChart from '../components/charts/DailyActivityChart';
import VitalChart from '../components/charts/VitalChart';
import { RecommendationCard } from './Recommendations';
import { VITAL_TYPES, STATUS_STYLES, formatReading } from '../utils/vitals';
import { MODES, formatDay, formatTime } from '../utils/care';
import { RESOURCE_TYPES } from '../utils/library';
import { formatDate, formatDateTime } from '../utils/format';

const WIDGET_INFO = {
  alerts: { title: 'Health alerts', icon: 'bi-exclamation-triangle' },
  profile: { title: 'Personal information', icon: 'bi-person' },
  fitness: { title: 'Fitness activity', icon: 'bi-activity' },
  vitals: { title: 'Vital signs', icon: 'bi-heart-pulse' },
  goals: { title: 'Goals', icon: 'bi-bullseye' },
  recommendations: { title: 'Recommendations', icon: 'bi-lightbulb' },
  appointments: { title: 'Upcoming appointments', icon: 'bi-calendar2-check' },
  badges: { title: 'Badges and points', icon: 'bi-award' },
  feed: { title: 'News and friends', icon: 'bi-newspaper' },
};
// Widgets with charts or long lists use the full width
const WIDE = ['fitness', 'vitals', 'badges'];

function Widget({ name, link, linkLabel, children }) {
  const info = WIDGET_INFO[name];
  return (
    <section className="card hp-card h-100" aria-labelledby={`widget-${name}`}>
      <div className="card-body d-flex flex-column">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 id={`widget-${name}`} className="h5 fw-semibold mb-0"><i className={`bi ${info.icon} text-primary me-2`} aria-hidden="true"></i>{info.title}</h2>
          {link && <Link to={link} className="small">{linkLabel || 'View all'}</Link>}
        </div>
        {children}
      </div>
    </section>
  );
}

// Change of a number compared with the previous week, shown as an arrow
function Trend({ now, before, unit }) {
  if (!before) return null;
  const diff = now - before;
  if (diff === 0) return <span className="small text-secondary">same as last week</span>;
  return (
    <span className={`small ${diff > 0 ? 'text-success' : 'text-danger'}`}>
      <i className={`bi ${diff > 0 ? 'bi-arrow-up' : 'bi-arrow-down'}`} aria-hidden="true"></i> {Math.abs(Math.round(diff))} {unit} vs last week
    </span>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [layout, setLayout] = useState([]); // [{ key, visible }]
  const [vitalChartType, setVitalChartType] = useState('bloodPressure');

  const load = useCallback(async () => {
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
      if (res.data.achievements.newBadges.length > 0) {
        setAlert({ type: 'success', message: `Congratulations! New badge: ${res.data.achievements.newBadges.join(', ')}.` });
      }
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openCustomize() {
    // Visible widgets first (in their order), then the hidden ones
    const hidden = data.allWidgets.filter((w) => !data.widgets.includes(w));
    setLayout([...data.widgets.map((key) => ({ key, visible: true })), ...hidden.map((key) => ({ key, visible: false }))]);
    setCustomizeOpen(true);
  }

  function move(index, direction) {
    const next = [...layout];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setLayout(next);
  }

  async function saveLayout(widgets) {
    try {
      const res = await api.put('/dashboard/widgets', { widgets });
      setData({ ...data, widgets: res.data.widgets });
      setAlert({ type: 'success', message: res.data.message });
      setCustomizeOpen(false);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  async function changeRecStatus(rec, status) {
    try {
      const res = await api.patch(`/recommendations/${rec._id}/status`, { status });
      setAlert({ type: 'success', message: res.data.message });
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  if (loading) return <LoadingSpinner />;
  if (!data) return <AlertMessage type="danger" message={alert?.message || 'Could not load the dashboard.'} />;

  const { profile, fitness, goals, vitals, alerts, recommendations, appointments, feed, achievements } = data;

  // The content of each widget
  const render = {
    alerts: () => (
      <Widget name="alerts" link="/vitals?status=abnormal" linkLabel="See readings">
        {alerts.length === 0 ? (
          <p className="text-success mb-0"><i className="bi bi-check-circle me-1" aria-hidden="true"></i>Your latest readings are all within the healthy range.</p>
        ) : (
          <ul className="list-unstyled mb-0" role="alert">
            {alerts.map((a) => (
              <li key={a._id} className="mb-2">
                <span className={`badge ${STATUS_STYLES[a.status].badge} me-1`}>{STATUS_STYLES[a.status].label}</span>
                <span className="fw-semibold">{VITAL_TYPES[a.type].label}</span>
                <div className="small">{a.message}</div>
              </li>
            ))}
          </ul>
        )}
      </Widget>
    ),
    profile: () => (
      <Widget name="profile" link="/profile" linkLabel="Edit">
        <dl className="row small mb-0">
          <dt className="col-5">Age</dt><dd className="col-7">{profile.age ?? '-'}</dd>
          <dt className="col-5">Height</dt><dd className="col-7">{profile.height ? `${profile.height} cm` : '-'}</dd>
          <dt className="col-5">Weight</dt><dd className="col-7">{profile.weight ? `${profile.weight} kg` : '-'}</dd>
          <dt className="col-5">BMI</dt><dd className="col-7">{profile.bmi ?? '-'}</dd>
          <dt className="col-5">Conditions</dt><dd className="col-7 mb-0">{profile.medicalConditions?.length ? profile.medicalConditions.join(', ') : 'None listed'}</dd>
        </dl>
      </Widget>
    ),
    fitness: () => (
      <Widget name="fitness" link="/fitness" linkLabel="Log a workout">
        <div className="row g-3 mb-3 text-center">
          <div className="col-4">
            <div className="fs-4 fw-bold">{fitness.week.minutes}</div>
            <div className="small text-secondary">active minutes (7 days)</div>
            <Trend now={fitness.week.minutes} before={fitness.previousWeek.minutes} unit="min" />
          </div>
          <div className="col-4">
            <div className="fs-4 fw-bold">{fitness.week.calories}</div>
            <div className="small text-secondary">kcal burned (7 days)</div>
            <Trend now={fitness.week.calories} before={fitness.previousWeek.calories} unit="kcal" />
          </div>
          <div className="col-4">
            <div className="fs-4 fw-bold">{fitness.week.workouts}</div>
            <div className="small text-secondary">workouts (7 days)</div>
          </div>
        </div>
        <div className="mb-2">
          <div className="d-flex justify-content-between small"><span>Weekly target: 150 active minutes</span><span>{Math.min(Math.round((fitness.week.minutes / 150) * 100), 100)}%</span></div>
          <div className="progress" role="progressbar" aria-label="Weekly activity target" aria-valuenow={Math.min(fitness.week.minutes, 150)} aria-valuemin="0" aria-valuemax="150">
            <div className="progress-bar" style={{ width: `${Math.min((fitness.week.minutes / 150) * 100, 100)}%` }}></div>
          </div>
        </div>
        <h3 className="h6 fw-semibold mt-3">Last 14 days</h3>
        <DailyActivityChart daily={fitness.daily} />
      </Widget>
    ),
    vitals: () => (
      <Widget name="vitals" link="/vitals" linkLabel="Record a reading">
        <div className="row g-2 mb-3">
          {Object.entries(VITAL_TYPES).map(([type, info]) => {
            const v = vitals.latest[type];
            return (
              <div className="col-6 col-md" key={type}>
                <div className="border rounded p-2 h-100">
                  <div className="small text-secondary">{info.label}</div>
                  {v ? (
                    <>
                      <div className="fw-bold">{formatReading(v)}</div>
                      <span className={`badge ${STATUS_STYLES[v.status].badge}`}>{STATUS_STYLES[v.status].label}</span>
                      <div className="small text-secondary">{formatDate(v.recordedAt)}</div>
                    </>
                  ) : <div className="small">No reading</div>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h3 className="h6 fw-semibold mb-0">Progress over the last 30 days</h3>
          <div className="btn-group btn-group-sm" role="group" aria-label="Choose the graph">
            {['bloodPressure', 'weight'].map((t) => (
              <button key={t} type="button" className={`btn ${vitalChartType === t ? 'btn-primary' : 'btn-outline-primary'}`}
                aria-pressed={vitalChartType === t} onClick={() => setVitalChartType(t)}>{VITAL_TYPES[t].label}</button>
            ))}
          </div>
        </div>
        {vitals[vitalChartType].length === 0 ? (
          <p className="small text-secondary mb-0">No {VITAL_TYPES[vitalChartType].label.toLowerCase()} readings in the last 30 days.</p>
        ) : <VitalChart type={vitalChartType} points={vitals[vitalChartType]} />}
      </Widget>
    ),
    goals: () => (
      <Widget name="goals" link="/goals" linkLabel="All goals">
        {goals.length === 0 ? <p className="small text-secondary mb-0">No active goals. <Link to="/goals">Set a goal</Link> to track your progress.</p> : goals.map((g) => (
          <div key={g._id} className="mb-3">
            <div className="d-flex justify-content-between small"><span className="fw-semibold">{g.title}</span><span>{g.progress.percent}%</span></div>
            <div className="progress" role="progressbar" aria-label={g.title} aria-valuenow={g.progress.percent} aria-valuemin="0" aria-valuemax="100">
              <div className="progress-bar bg-success" style={{ width: `${g.progress.percent}%` }}></div>
            </div>
            <div className="small text-secondary">{g.progress.achieved} of {g.targetValue} {g.targetType === 'distance' ? 'km' : 'min'} · {g.progress.daysLeft} day(s) left</div>
          </div>
        ))}
      </Widget>
    ),
    recommendations: () => (
      <Widget name="recommendations" link="/recommendations" linkLabel="All recommendations">
        {!data.adviceConsent ? (
          <p className="small mb-0">Personalised recommendations need your consent. <Link to="/recommendations">Turn them on</Link>.</p>
        ) : recommendations.length === 0 ? (
          <p className="small text-secondary mb-0">No active recommendations. Great job!</p>
        ) : (
          <div className="d-flex flex-column gap-2">
            {recommendations.map((r) => <RecommendationCard key={r._id} rec={r} onStatus={changeRecStatus} compact />)}
          </div>
        )}
      </Widget>
    ),
    appointments: () => (
      <Widget name="appointments" link="/appointments" linkLabel="All appointments">
        {appointments.length === 0 ? <p className="small text-secondary mb-0">No upcoming appointments. <Link to="/doctors">Find a doctor</Link>.</p> : (
          <ul className="list-unstyled mb-0">
            {appointments.map((a) => (
              <li key={a._id} className="mb-2">
                <div className="fw-semibold">Dr. {a.doctor?.name}</div>
                <div className="small">{formatDay(a.startAt)}, {formatTime(a.startAt)} · <i className={`bi ${MODES[a.mode].icon}`} aria-hidden="true"></i> {MODES[a.mode].label}</div>
              </li>
            ))}
          </ul>
        )}
      </Widget>
    ),
    badges: () => (
      <Widget name="badges">
        <div className="d-flex flex-wrap align-items-center gap-4 mb-3">
          <div><div className="fs-3 fw-bold text-primary">{achievements.points}</div><div className="small text-secondary">points</div></div>
          <div><div className="fs-3 fw-bold">Level {achievements.level}</div><div className="small text-secondary">{achievements.nextLevelAt - achievements.points} points to level {achievements.level + 1}</div></div>
          <div><div className="fs-3 fw-bold">{achievements.badges.filter((b) => b.earned).length}/{achievements.badges.length}</div><div className="small text-secondary">badges earned</div></div>
        </div>
        <div className="row g-2">
          {achievements.badges.map((b) => (
            <div className="col-6 col-md-4 col-xl" key={b.key}>
              <div className={`border rounded p-2 text-center h-100 ${b.earned ? 'hp-badge-earned' : 'hp-badge-locked'}`}>
                <i className={`bi ${b.icon} fs-3`} aria-hidden="true"></i>
                <div className="small fw-semibold">{b.name}</div>
                <div className="small">{b.description}</div>
                <div className="small">{b.earned ? <span className="text-success">Earned {formatDate(b.earnedAt)}</span> : <span className="text-secondary">Locked · {b.points} pts</span>}</div>
              </div>
            </div>
          ))}
        </div>
      </Widget>
    ),
    feed: () => (
      <Widget name="feed">
        <h3 className="h6 fw-semibold">New in the library</h3>
        {feed.newResources.length === 0 ? <p className="small text-secondary">Nothing new yet.</p> : (
          <ul className="list-unstyled small mb-3">
            {feed.newResources.map((r) => (
              <li key={r._id} className="mb-1">
                <i className={`bi ${RESOURCE_TYPES[r.type].icon} me-1`} aria-hidden="true"></i>
                <Link to={`/library/${r._id}`}>{r.title}</Link> <span className="text-secondary">· {r.category}</span>
              </li>
            ))}
          </ul>
        )}
        <h3 className="h6 fw-semibold">Friends&apos; activity</h3>
        {feed.friendWorkouts.length === 0 ? <p className="small text-secondary mb-0">No recent activity from friends. <Link to="/friends">Connect with friends</Link>.</p> : (
          <ul className="list-unstyled small mb-0">
            {feed.friendWorkouts.map((w) => (
              <li key={w._id} className="mb-1">
                <span className="fw-semibold">{w.user?.name}</span> did {w.durationMinutes} min of {w.activityType.toLowerCase()}
                {w.distanceKm ? ` (${w.distanceKm} km)` : ''} <span className="text-secondary">· {formatDate(w.date)}</span>
              </li>
            ))}
          </ul>
        )}
      </Widget>
    ),
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Hello, {user.name.split(' ')[0]}!</h1>
          <p className="text-secondary mb-0">Your health at a glance · {formatDateTime(new Date())}</p>
        </div>
        <button type="button" className="btn btn-outline-primary" onClick={openCustomize}>
          <i className="bi bi-grid-1x2 me-1" aria-hidden="true"></i>Customise dashboard
        </button>
      </div>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <div className="row g-4">
        {data.widgets.map((key) => (
          <div key={key} className={WIDE.includes(key) ? 'col-12' : 'col-lg-6'}>{render[key]()}</div>
        ))}
      </div>
      <p className="small text-secondary mt-4 mb-0">
        <i className="bi bi-info-circle me-1" aria-hidden="true"></i>
        Healthpulse shows your own data and general guidance. It does not give medical advice - please consult a doctor about any concerns.
      </p>

      <FormModal show={customizeOpen} title="Customise dashboard" onClose={() => setCustomizeOpen(false)}>
        <div className="modal-body">
          <p className="small text-secondary">Choose what to show and use the arrows to change the order.</p>
          <ul className="list-group">
            {layout.map((item, index) => (
              <li key={item.key} className="list-group-item d-flex justify-content-between align-items-center">
                <div className="form-check mb-0">
                  <input className="form-check-input" type="checkbox" id={`widget-toggle-${item.key}`} checked={item.visible}
                    onChange={() => setLayout(layout.map((l) => (l.key === item.key ? { ...l, visible: !l.visible } : l)))} />
                  <label className="form-check-label" htmlFor={`widget-toggle-${item.key}`}>
                    <i className={`bi ${WIDGET_INFO[item.key].icon} me-1`} aria-hidden="true"></i>{WIDGET_INFO[item.key].title}
                  </label>
                </div>
                <div className="btn-group btn-group-sm">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${WIDGET_INFO[item.key].title} up`}>
                    <i className="bi bi-arrow-up" aria-hidden="true"></i>
                  </button>
                  <button type="button" className="btn btn-outline-secondary" onClick={() => move(index, 1)} disabled={index === layout.length - 1} aria-label={`Move ${WIDGET_INFO[item.key].title} down`}>
                    <i className="bi bi-arrow-down" aria-hidden="true"></i>
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {layout.every((l) => !l.visible) && <div className="text-danger small mt-2" role="alert">Please keep at least one widget.</div>}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary me-auto" onClick={() => saveLayout(data.allWidgets)}>Reset to default</button>
          <button type="button" className="btn btn-outline-secondary" onClick={() => setCustomizeOpen(false)}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={layout.every((l) => !l.visible)}
            onClick={() => saveLayout(layout.filter((l) => l.visible).map((l) => l.key))}>Save layout</button>
        </div>
      </FormModal>
    </div>
  );
}

export default Dashboard;
