import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { MODES, APPOINTMENT_STATUS, formatDay, formatTime, formatFileSize } from '../utils/care';
import { VITAL_TYPES, STATUS_STYLES, formatReading } from '../utils/vitals';
import { formatDate, formatDateTime } from '../utils/format';
import openDocument from '../utils/openDocument';

// List of patients who share records with the logged-in doctor
export function DoctorPatientList() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    api.get('/shares/patients')
      .then((res) => setPatients(res.data.patients))
      .catch((error) => setAlert(getErrorMessage(error)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="h3 fw-bold mb-1">Shared patient records</h1>
      <p className="text-secondary">Patients who have chosen to share health data with you. You only see what each patient has shared.</p>
      {alert && <AlertMessage type="danger" message={alert} />}
      {loading ? <LoadingSpinner /> : patients.length === 0 ? (
        <div className="card hp-card"><EmptyState icon="bi-folder2" title="No shared records yet" text="When a patient shares records with you, they appear here." /></div>
      ) : (
        <div className="row g-3">
          {patients.map((p) => (
            <div className="col-md-6 col-xl-4" key={p.user._id}>
              <div className="card hp-card h-100">
                <div className="card-body d-flex flex-column">
                  <h2 className="h6 fw-bold mb-1">{p.user.name}</h2>
                  <div className="small text-secondary mb-2">{[p.user.age && `${p.user.age} years`, p.user.gender].filter(Boolean).join(' · ')}</div>
                  <div className="small mb-1">Shared: {[...p.dataTypes, ...(p.documentCount ? [`${p.documentCount} document(s)`] : [])].join(', ')}</div>
                  <div className="small text-secondary mb-3">Updated {formatDate(p.updatedAt)}</div>
                  <Link to={`/doctor/patients/${p.user._id}`} className="btn btn-outline-primary btn-sm mt-auto">Review records</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// One patient's shared records
export function PatientRecords() {
  const { userId } = useParams();
  const [records, setRecords] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    api.get(`/shares/patients/${userId}`)
      .then((res) => setRecords(res.data.records))
      .catch((error) => setAlert(getErrorMessage(error)))
      .finally(() => setLoading(false));
  }, [userId]);

  async function view(doc) {
    try {
      await openDocument(doc._id);
    } catch (error) {
      setAlert(error.message);
    }
  }

  if (loading) return <LoadingSpinner />;
  if (!records) {
    return (
      <div>
        <AlertMessage type="warning" message={alert || 'No records.'} />
        <Link to="/doctor/patients">Back to shared records</Link>
      </div>
    );
  }

  return (
    <div>
      <Link to="/doctor/patients" className="d-inline-block mb-3"><i className="bi bi-arrow-left me-1" aria-hidden="true"></i>All shared records</Link>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h3 fw-bold mb-0">{records.patient.name}</h1>
        <Link to={`/messages/${records.patient._id}`} className="btn btn-outline-primary"><i className="bi bi-chat-dots me-1" aria-hidden="true"></i>Message patient</Link>
      </div>
      {alert && <AlertMessage type="danger" message={alert} onClose={() => setAlert(null)} />}
      {records.note && <div className="alert alert-info"><strong>Note from the patient:</strong> {records.note}</div>}

      <div className="row g-4">
        <div className="col-lg-4">
          {records.profile && (
            <div className="card hp-card mb-4">
              <div className="card-body">
                <h2 className="h5 fw-semibold">Personal information</h2>
                <dl className="row small mb-0">
                  <dt className="col-5">Age</dt><dd className="col-7">{records.profile.age ?? '-'}</dd>
                  <dt className="col-5">Gender</dt><dd className="col-7">{records.profile.gender ?? '-'}</dd>
                  <dt className="col-5">Height</dt><dd className="col-7">{records.profile.height ? `${records.profile.height} cm` : '-'}</dd>
                  <dt className="col-5">Weight</dt><dd className="col-7">{records.profile.weight ? `${records.profile.weight} kg` : '-'}</dd>
                  <dt className="col-5">Conditions</dt>
                  <dd className="col-7 mb-0">{records.profile.medicalConditions?.length ? records.profile.medicalConditions.join(', ') : records.profile.noKnownConditions ? 'No known conditions' : '-'}</dd>
                </dl>
              </div>
            </div>
          )}
          <div className="card hp-card mb-4">
            <div className="card-body">
              <h2 className="h5 fw-semibold">Documents</h2>
              {records.documents.length === 0 ? <p className="small text-secondary mb-0">No documents shared.</p> : (
                <ul className="list-unstyled mb-0">
                  {records.documents.map((d) => (
                    <li key={d._id} className="mb-2">
                      <button type="button" className="btn btn-link p-0 text-start" onClick={() => view(d)}>
                        <i className="bi bi-file-earmark-medical me-1" aria-hidden="true"></i>{d.title}
                      </button>
                      <div className="small text-secondary">{d.originalName} · {formatFileSize(d.size)}</div>
                      {d.description && <div className="small">{d.description}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="card hp-card">
            <div className="card-body">
              <h2 className="h5 fw-semibold">Appointments with you</h2>
              <ul className="list-unstyled small mb-0">
                {records.appointments.map((a) => (
                  <li key={a._id} className="mb-2">
                    <span className={`badge ${APPOINTMENT_STATUS[a.status].badge} me-1`}>{APPOINTMENT_STATUS[a.status].label}</span>
                    {formatDay(a.startAt)} {formatTime(a.startAt)} · {MODES[a.mode].label}
                    <div className="text-secondary">{a.reason}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          {records.vitals && (
            <div className="card hp-card mb-4">
              <div className="card-body">
                <h2 className="h5 fw-semibold">Vital signs</h2>
                {records.vitals.length === 0 ? <p className="small text-secondary mb-0">No readings recorded.</p> : (
                  <div className="table-responsive" style={{ maxHeight: 400 }}>
                    <table className="table table-sm align-middle">
                      <thead><tr><th scope="col">Date</th><th scope="col">Vital sign</th><th scope="col">Reading</th><th scope="col">Status</th></tr></thead>
                      <tbody>
                        {records.vitals.map((v) => (
                          <tr key={v._id}>
                            <td className="small">{formatDateTime(v.recordedAt)}</td>
                            <td>{VITAL_TYPES[v.type].label}</td>
                            <td>{formatReading(v)}</td>
                            <td><span className={`badge ${STATUS_STYLES[v.status].badge}`}>{STATUS_STYLES[v.status].label}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
          {records.workouts && (
            <div className="card hp-card">
              <div className="card-body">
                <h2 className="h5 fw-semibold">Workouts</h2>
                {records.workouts.length === 0 ? <p className="small text-secondary mb-0">No workouts recorded.</p> : (
                  <div className="table-responsive" style={{ maxHeight: 400 }}>
                    <table className="table table-sm align-middle">
                      <thead><tr><th scope="col">Date</th><th scope="col">Activity</th><th scope="col">Duration</th><th scope="col">Intensity</th><th scope="col">Calories</th></tr></thead>
                      <tbody>
                        {records.workouts.map((w) => (
                          <tr key={w._id}>
                            <td className="small">{formatDate(w.date)}</td>
                            <td>{w.activityType}{w.distanceKm ? ` (${w.distanceKm} km)` : ''}</td>
                            <td>{w.durationMinutes} min</td>
                            <td>{w.intensity}</td>
                            <td>{w.caloriesBurned} kcal</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
          {!records.vitals && !records.workouts && (
            <div className="card hp-card"><EmptyState icon="bi-lock" title="No health data shared" text="The patient has only shared the items on the left." /></div>
          )}
        </div>
      </div>
    </div>
  );
}
