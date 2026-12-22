import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { VITAL_TYPES, SUGAR_CONTEXTS, STATUS_STYLES, REMINDER_INTERVALS, formatReading, parseVitalsFile } from '../utils/vitals';
import { formatDateTime } from '../utils/format';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';
import VitalFormModal from '../components/VitalFormModal';
import ReminderFormModal from '../components/ReminderFormModal';
import VitalChart from '../components/charts/VitalChart';

const emptyFilters = { type: '', status: '', from: '', to: '' };

function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.normal;
  return <span className={`badge ${style.badge}`}>{style.label}</span>;
}

// Turns the date filters (YYYY-MM-DD in the user's time zone) into the
// exact start / end times the API expects.
function toApiFilters(filters) {
  const params = {};
  if (filters.type) params.type = filters.type;
  if (filters.status) params.status = filters.status;
  if (filters.from) params.from = new Date(`${filters.from}T00:00:00`).toISOString();
  if (filters.to) params.to = new Date(`${filters.to}T23:59:59`).toISOString();
  return params;
}

function Vitals() {
  const { updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const [summary, setSummary] = useState(null);
  const [vitals, setVitals] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ ...emptyFilters, status: searchParams.get('status') || '' });
  const [applied, setApplied] = useState({ ...emptyFilters, status: searchParams.get('status') || '' });
  const [filterError, setFilterError] = useState('');
  const [view, setView] = useState('table');
  const [chartType, setChartType] = useState('bloodPressure');
  const [chartPoints, setChartPoints] = useState([]);
  const [reminders, setReminders] = useState([]);

  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [importErrors, setImportErrors] = useState([]);
  const [importing, setImporting] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [defaultType, setDefaultType] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState(null);
  const [reminderToDelete, setReminderToDelete] = useState(null);

  // Load the summary, the filtered table and the reminders
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, listRes, reminderRes] = await Promise.all([
        api.get('/vitals/summary'),
        api.get('/vitals', { params: { ...toApiFilters(applied), page, limit: 10 } }),
        api.get('/reminders'),
      ]);
      setSummary(summaryRes.data);
      setVitals(listRes.data.vitals);
      setTotal(listRes.data.total);
      setPages(listRes.data.pages);
      setReminders(reminderRes.data.reminders);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  // Load the points for the graph (uses the same date filters)
  const loadChart = useCallback(async () => {
    try {
      const { type, status, ...dates } = toApiFilters(applied); // eslint-disable-line no-unused-vars
      const res = await api.get('/vitals/chart', { params: { ...dates, type: chartType } });
      setChartPoints(res.data.points);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }, [applied, chartType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (view === 'graph') loadChart();
  }, [view, loadChart]);

  // A reminder notification links to /vitals?add=bloodPressure - open the form straight away
  useEffect(() => {
    const addType = searchParams.get('add');
    if (addType && VITAL_TYPES[addType]) {
      setEditing(null);
      setDefaultType(addType);
      setFormOpen(true);
      searchParams.delete('add');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  function applyFilters(e) {
    e.preventDefault();
    if (filters.from && filters.to && filters.from > filters.to) {
      setFilterError('The "to" date must be on or after the "from" date.');
      return;
    }
    setFilterError('');
    setPage(1);
    setApplied(filters);
  }

  function clearFilters() {
    setFilters(emptyFilters);
    setApplied(emptyFilters);
    setFilterError('');
    setPage(1);
  }

  function openAdd(type = '') {
    setEditing(null);
    setDefaultType(type);
    setFormOpen(true);
  }

  function handleSaved(data) {
    setFormOpen(false);
    if (data.user) updateUser(data.user);
    const isAlert = data.vital && data.vital.status !== 'normal';
    setAlert({
      type: isAlert ? 'warning' : 'success',
      message: isAlert ? `${data.message} ${data.vital.alertMessage}` : data.message,
    });
    loadData();
    if (view === 'graph') loadChart();
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      const res = await api.delete(`/vitals/${toDelete._id}`);
      if (res.data.user) updateUser(res.data.user);
      setAlert({ type: 'success', message: res.data.message });
      setToDelete(null);
      loadData();
      if (view === 'graph') loadChart();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  // Import: read the file in the browser, then send the rows to the server
  async function handleImportFile(e) {
    const file = e.target.files[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setImportErrors([]);
    if (file.size > 1024 * 1024) {
      setAlert({ type: 'danger', message: 'The file is too large. Please choose a file under 1 MB.' });
      return;
    }
    setImporting(true);
    try {
      const text = await file.text();
      const records = parseVitalsFile(text, file.name);
      const res = await api.post('/vitals/import', { records });
      if (res.data.user) updateUser(res.data.user);
      setAlert({ type: res.data.abnormal > 0 ? 'warning' : 'success', message: res.data.message });
      loadData();
      if (view === 'graph') loadChart();
    } catch (error) {
      setAlert({ type: 'danger', message: error.response ? getErrorMessage(error) : error.message });
      setImportErrors(error.response?.data?.rowErrors || []);
    } finally {
      setImporting(false);
    }
  }

  async function toggleReminder(reminder) {
    try {
      const res = await api.patch(`/reminders/${reminder._id}/toggle`);
      setAlert({ type: 'success', message: res.data.message });
      loadData();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  async function confirmDeleteReminder() {
    setBusy(true);
    try {
      const res = await api.delete(`/reminders/${reminderToDelete._id}`);
      setAlert({ type: 'success', message: res.data.message });
      setReminderToDelete(null);
      loadData();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  const intervalLabel = (hours) => REMINDER_INTERVALS.find((i) => i.hours === hours)?.label || `Every ${hours} hours`;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Vital signs</h1>
          <p className="text-secondary mb-0">Record and track your blood pressure, heart rate, weight, blood sugar and cholesterol.</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <input ref={fileInputRef} type="file" accept=".csv,.json" className="d-none" onChange={handleImportFile}
            aria-label="Choose a CSV or JSON file to import" />
          <button type="button" className="btn btn-outline-primary" onClick={() => fileInputRef.current.click()} disabled={importing}>
            {importing ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span> : <i className="bi bi-upload me-2" aria-hidden="true"></i>}
            Import from device / app
          </button>
          <button type="button" className="btn btn-primary" onClick={() => openAdd()}>
            <i className="bi bi-plus-lg me-2" aria-hidden="true"></i>Add reading
          </button>
        </div>
      </div>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}
      {importErrors.length > 0 && (
        <div className="alert alert-danger" role="alert">
          <strong>Problems found in the file:</strong>
          <ul className="mb-0 mt-1">
            {importErrors.map((row) => (
              <li key={row.row}>Row {row.row}: {row.errors.join(' ')}</li>
            ))}
          </ul>
        </div>
      )}

      {loading && !summary ? (
        <LoadingSpinner />
      ) : (
        <>
          {/* ---------- Latest reading of each type ---------- */}
          <h2 className="h5 fw-semibold mb-3">Latest readings</h2>
          <div className="row g-3 mb-4">
            {Object.entries(VITAL_TYPES).map(([type, info]) => {
              const latest = summary?.latest?.[type];
              return (
                <div className="col-sm-6 col-lg" key={type}>
                  <div className={`card hp-card h-100 ${latest && latest.status !== 'normal' ? 'border-warning' : ''}`}>
                    <div className="card-body">
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <span className="hp-label-muted"><i className={`bi ${info.icon} me-1`} aria-hidden="true"></i>{info.label}</span>
                        {latest && <StatusBadge status={latest.status} />}
                      </div>
                      {latest ? (
                        <>
                          <div className="fs-4 fw-bold">{formatReading(latest)}</div>
                          <div className="small text-secondary">
                            {formatDateTime(latest.recordedAt)}
                            {latest.context && ` · ${SUGAR_CONTEXTS[latest.context]}`}
                          </div>
                          {latest.healthyRange && <div className="small text-secondary">Healthy: {latest.healthyRange}</div>}
                        </>
                      ) : (
                        <button type="button" className="btn btn-link p-0" onClick={() => openAdd(type)}>Add first reading</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ---------- Alerts from the last 30 days ---------- */}
          {summary?.recentAlerts?.length > 0 && (
            <div className="card hp-card border-warning mb-4">
              <div className="card-body">
                <h2 className="h5 fw-semibold mb-3">
                  <i className="bi bi-exclamation-triangle-fill text-warning me-2" aria-hidden="true"></i>
                  Alerts in the last 30 days
                </h2>
                <ul className="list-unstyled mb-0">
                  {summary.recentAlerts.map((v) => (
                    <li key={v._id} className="mb-2">
                      <StatusBadge status={v.status} /> <span className="small text-secondary">{formatDateTime(v.recordedAt)}</span>
                      <div>{v.alertMessage}</div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="row g-4">
            {/* ---------- History: filters + table / graph ---------- */}
            <div className="col-lg-8">
              <div className="card hp-card">
                <div className="card-body">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                    <h2 className="h5 fw-semibold mb-0">History</h2>
                    <div className="btn-group" role="group" aria-label="Choose how to show the history">
                      <button type="button" className={`btn btn-sm ${view === 'table' ? 'btn-primary' : 'btn-outline-primary'}`}
                        aria-pressed={view === 'table'} onClick={() => setView('table')}>
                        <i className="bi bi-table me-1" aria-hidden="true"></i>Table
                      </button>
                      <button type="button" className={`btn btn-sm ${view === 'graph' ? 'btn-primary' : 'btn-outline-primary'}`}
                        aria-pressed={view === 'graph'} onClick={() => setView('graph')}>
                        <i className="bi bi-graph-up me-1" aria-hidden="true"></i>Graph
                      </button>
                    </div>
                  </div>

                  <form className="row g-2 align-items-end mb-3" onSubmit={applyFilters} noValidate>
                    {view === 'table' && (
                      <>
                        <div className="col-sm-6 col-md-3">
                          <label htmlFor="filter-type" className="form-label small mb-1">Vital sign</label>
                          <select id="filter-type" className="form-select form-select-sm" value={filters.type}
                            onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
                            <option value="">All</option>
                            {Object.entries(VITAL_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
                          </select>
                        </div>
                        <div className="col-sm-6 col-md-3">
                          <label htmlFor="filter-status" className="form-label small mb-1">Status</label>
                          <select id="filter-status" className="form-select form-select-sm" value={filters.status}
                            onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                            <option value="">All</option>
                            <option value="abnormal">Outside healthy range</option>
                            {Object.entries(STATUS_STYLES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                          </select>
                        </div>
                      </>
                    )}
                    <div className="col-sm-6 col-md">
                      <label htmlFor="filter-from" className="form-label small mb-1">From</label>
                      <input id="filter-from" type="date" className="form-control form-control-sm" value={filters.from}
                        onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
                    </div>
                    <div className="col-sm-6 col-md">
                      <label htmlFor="filter-to" className="form-label small mb-1">To</label>
                      <input id="filter-to" type="date" className={`form-control form-control-sm ${filterError ? 'is-invalid' : ''}`}
                        value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })}
                        aria-describedby={filterError ? 'filter-error' : undefined} />
                    </div>
                    <div className="col-12 col-md-auto d-flex gap-2">
                      <button type="submit" className="btn btn-sm btn-primary">Apply</button>
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={clearFilters}>Clear</button>
                    </div>
                    {filterError && <div id="filter-error" className="col-12 text-danger small" role="alert">{filterError}</div>}
                  </form>

                  {view === 'table' ? (
                    vitals.length === 0 ? (
                      <EmptyState icon="bi-heart-pulse" title="No readings found"
                        text={total === 0 && !applied.type && !applied.status && !applied.from && !applied.to
                          ? 'Add your first reading or import a file from your device.'
                          : 'Try changing the filters.'} />
                    ) : (
                      <>
                        <div className="table-responsive">
                          <table className="table table-hover align-middle">
                            <caption className="visually-hidden">Vital sign readings, newest first</caption>
                            <thead>
                              <tr>
                                <th scope="col">Date and time</th>
                                <th scope="col">Vital sign</th>
                                <th scope="col">Reading</th>
                                <th scope="col">Status</th>
                                <th scope="col"><span className="visually-hidden">Actions</span></th>
                              </tr>
                            </thead>
                            <tbody>
                              {vitals.map((v) => (
                                <tr key={v._id}>
                                  <td className="small">{formatDateTime(v.recordedAt)}</td>
                                  <td>
                                    {VITAL_TYPES[v.type].label}
                                    {v.context && <div className="small text-secondary">{SUGAR_CONTEXTS[v.context]}</div>}
                                    {v.source === 'import' && <span className="badge bg-light text-dark border ms-1">Imported</span>}
                                  </td>
                                  <td className="fw-semibold">
                                    {formatReading(v)}
                                    {v.notes && <div className="small text-secondary fw-normal">{v.notes}</div>}
                                  </td>
                                  <td><StatusBadge status={v.status} /></td>
                                  <td className="text-end text-nowrap">
                                    <button type="button" className="btn btn-sm btn-outline-primary me-1"
                                      onClick={() => { setEditing(v); setFormOpen(true); }}
                                      aria-label={`Edit ${VITAL_TYPES[v.type].label} reading from ${formatDateTime(v.recordedAt)}`}>
                                      <i className="bi bi-pencil" aria-hidden="true"></i>
                                    </button>
                                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(v)}
                                      aria-label={`Delete ${VITAL_TYPES[v.type].label} reading from ${formatDateTime(v.recordedAt)}`}>
                                      <i className="bi bi-trash" aria-hidden="true"></i>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                          <span className="small text-secondary">{total} reading(s)</span>
                          <Pagination page={page} pages={pages} onChange={setPage} label="Vital sign pages" />
                        </div>
                      </>
                    )
                  ) : (
                    <>
                      <div className="mb-3" style={{ maxWidth: 280 }}>
                        <label htmlFor="chart-type" className="form-label small mb-1">Show graph for</label>
                        <select id="chart-type" className="form-select form-select-sm" value={chartType} onChange={(e) => setChartType(e.target.value)}>
                          {Object.entries(VITAL_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
                        </select>
                      </div>
                      {chartPoints.length === 0 ? (
                        <EmptyState icon="bi-graph-up" title={`No ${VITAL_TYPES[chartType].label.toLowerCase()} readings in this period`}
                          text="Without a 'from' date the graph shows the last 90 days." />
                      ) : (
                        <>
                          <VitalChart type={chartType} points={chartPoints} />
                          <p className="small text-secondary mt-2 mb-0">
                            Point colours: <span className="text-success fw-semibold">green = normal</span>, <span className="text-warning fw-semibold">yellow = elevated</span>, <span className="text-danger fw-semibold">red = high</span>, <span className="text-info fw-semibold">blue = low</span>.
                          </p>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* ---------- Reminders ---------- */}
            <div className="col-lg-4">
              <div className="card hp-card">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h2 className="h5 fw-semibold mb-0">Reminders</h2>
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => { setEditingReminder(null); setReminderOpen(true); }}>
                      <i className="bi bi-alarm me-1" aria-hidden="true"></i>New
                    </button>
                  </div>
                  {reminders.length === 0 ? (
                    <p className="text-secondary small mb-0">No reminders yet. Create one to be reminded to take measurements regularly.</p>
                  ) : (
                    <ul className="list-group list-group-flush">
                      {reminders.map((r) => (
                        <li key={r._id} className="list-group-item px-0">
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <div>
                              <div className="fw-semibold">
                                {VITAL_TYPES[r.vitalType].label}
                                {!r.active && <span className="badge bg-secondary ms-2">Paused</span>}
                              </div>
                              <div className="small text-secondary">{intervalLabel(r.intervalHours)}</div>
                              {r.active && <div className="small text-secondary">Next: {formatDateTime(r.nextDueAt)}</div>}
                              {r.note && <div className="small fst-italic">{r.note}</div>}
                            </div>
                            <div className="btn-group btn-group-sm">
                              <button type="button" className="btn btn-outline-secondary" onClick={() => toggleReminder(r)}
                                aria-label={`${r.active ? 'Pause' : 'Resume'} ${VITAL_TYPES[r.vitalType].label} reminder`}>
                                <i className={`bi ${r.active ? 'bi-pause' : 'bi-play'}`} aria-hidden="true"></i>
                              </button>
                              <button type="button" className="btn btn-outline-primary" onClick={() => { setEditingReminder(r); setReminderOpen(true); }}
                                aria-label={`Edit ${VITAL_TYPES[r.vitalType].label} reminder`}>
                                <i className="bi bi-pencil" aria-hidden="true"></i>
                              </button>
                              <button type="button" className="btn btn-outline-danger" onClick={() => setReminderToDelete(r)}
                                aria-label={`Delete ${VITAL_TYPES[r.vitalType].label} reminder`}>
                                <i className="bi bi-trash" aria-hidden="true"></i>
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="card hp-card mt-4">
                <div className="card-body small">
                  <h2 className="h6 fw-semibold">Importing from a device or app</h2>
                  <p className="mb-1">Export your readings as <strong>CSV</strong> or <strong>JSON</strong> with these columns:</p>
                  <code>type, systolic, diastolic, value, context, recordedAt</code>
                  <p className="mt-2 mb-0 text-secondary">
                    Types: bloodPressure, heartRate, weight, bloodSugar (context: fasting, afterMeal or random), cholesterol.
                    Every row is checked; if any row is invalid, nothing is imported.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <VitalFormModal show={formOpen} vital={editing} defaultType={defaultType} onClose={() => setFormOpen(false)} onSaved={handleSaved} />
      <ReminderFormModal show={reminderOpen} reminder={editingReminder} onClose={() => setReminderOpen(false)}
        onSaved={(message) => { setReminderOpen(false); setAlert({ type: 'success', message }); loadData(); }} />
      <ConfirmModal show={!!toDelete} title="Delete reading"
        message={toDelete ? `Delete the ${VITAL_TYPES[toDelete.type].label.toLowerCase()} reading of ${formatReading(toDelete)}? This cannot be undone.` : ''}
        confirmText="Delete" confirmVariant="danger" onConfirm={confirmDelete} onCancel={() => setToDelete(null)} busy={busy} />
      <ConfirmModal show={!!reminderToDelete} title="Delete reminder" message="Delete this reminder? You will no longer be reminded."
        confirmText="Delete" confirmVariant="danger" onConfirm={confirmDeleteReminder} onCancel={() => setReminderToDelete(null)} busy={busy} />
    </div>
  );
}

export default Vitals;
