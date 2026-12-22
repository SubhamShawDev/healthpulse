import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import FormModal from '../components/FormModal';
import FormInput from '../components/FormInput';
import MonthCalendar from '../components/MonthCalendar';
import StarRating from '../components/StarRating';
import { MODES, APPOINTMENT_STATUS, formatDay, formatTime, dayKey, canJoinCall } from '../utils/care';

// Appointments for users (with their doctors) and doctors (with their patients)
function Appointments() {
  const { user } = useAuth();
  const isDoctor = user.role === 'doctor';
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState(searchParams.get('tab') === 'past' ? 'past' : 'upcoming');
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(location.state?.message ? { type: 'success', message: location.state.message } : null);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState('');

  const [toCancel, setToCancel] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [toComplete, setToComplete] = useState(null);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const approved = !isDoctor || user.doctorProfile?.approvalStatus === 'approved';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/appointments', { params: { scope: tab } });
      setAppointments(res.data.appointments);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  // Number of appointments on each day, for the calendar
  const counts = useMemo(() => {
    const map = {};
    appointments.forEach((a) => {
      if (a.status === 'cancelled') return;
      const key = dayKey(a.startAt);
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [appointments]);

  const visible = selectedDay ? appointments.filter((a) => dayKey(a.startAt) === selectedDay) : appointments;

  async function confirmCancel(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.patch(`/appointments/${toCancel._id}/cancel`, { reason: cancelReason });
      setAlert({ type: 'success', message: res.data.message });
      setToCancel(null);
      load();
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function confirmComplete(e) {
    e.preventDefault();
    if (notes.trim().length < 5) return setErrors({ doctorNotes: 'Please write consultation notes (at least 5 characters).' });
    setBusy(true);
    try {
      const res = await api.patch(`/appointments/${toComplete._id}/complete`, { doctorNotes: notes.trim() });
      setAlert({ type: 'success', message: res.data.message });
      setToComplete(null);
      load();
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
    return undefined;
  }

  const otherPerson = (a) => (isDoctor ? a.user : a.doctor);
  const otherName = (a) => {
    const person = otherPerson(a);
    if (!person) return 'Deleted account';
    return isDoctor ? person.name : `Dr. ${person.name}`;
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">{isDoctor ? 'Patient appointments' : 'My appointments'}</h1>
          <p className="text-secondary mb-0">
            {isDoctor ? 'Consultations booked in your slots.' : 'Your consultations with doctors.'}
          </p>
        </div>
        {isDoctor ? (
          approved && <Link to="/doctor/slots" className="btn btn-primary"><i className="bi bi-calendar-plus me-2" aria-hidden="true"></i>Manage my slots</Link>
        ) : (
          <Link to="/doctors" className="btn btn-primary"><i className="bi bi-search me-2" aria-hidden="true"></i>Book a new appointment</Link>
        )}
      </div>

      {!approved && (
        <div className="alert alert-warning" role="status">
          Your doctor account is waiting for admin approval. Patients cannot see you yet and you cannot open slots until you are approved.
        </div>
      )}
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <ul className="nav nav-pills mb-3" role="tablist">
        {['upcoming', 'past'].map((t) => (
          <li className="nav-item" key={t} role="presentation">
            <button type="button" role="tab" aria-selected={tab === t} className={`nav-link ${tab === t ? 'active' : ''}`}
              onClick={() => { setTab(t); setSelectedDay(''); }}>
              {t === 'upcoming' ? 'Upcoming' : 'Past and cancelled'}
            </button>
          </li>
        ))}
      </ul>

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card hp-card">
            <div className="card-body">
              <MonthCalendar month={month} onMonthChange={setMonth} counts={counts} selected={selectedDay}
                onSelect={(key) => setSelectedDay(selectedDay === key ? '' : key)} label="appointments" />
              {selectedDay && (
                <button type="button" className="btn btn-link btn-sm p-0 mt-2" onClick={() => setSelectedDay('')}>Show all days</button>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          {loading ? (
            <LoadingSpinner />
          ) : visible.length === 0 ? (
            <div className="card hp-card">
              <EmptyState icon="bi-calendar2-week" title={selectedDay ? 'No appointments on this day' : `No ${tab} appointments`}
                text={!isDoctor && tab === 'upcoming' ? 'Find a doctor and book one of their open time slots.' : ''}>
                {!isDoctor && tab === 'upcoming' && <Link to="/doctors" className="btn btn-primary btn-sm">Find a doctor</Link>}
              </EmptyState>
            </div>
          ) : (
            visible.map((a) => {
              const person = otherPerson(a);
              const future = new Date(a.startAt) > new Date();
              const started = !future;
              return (
                <div className="card hp-card mb-3" key={a._id}>
                  <div className="card-body">
                    <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
                      <div>
                        <h2 className="h6 fw-bold mb-0">{otherName(a)}</h2>
                        {!isDoctor && a.doctor && <div className="small text-secondary">{a.doctor.doctorProfile?.specialization}</div>}
                        {isDoctor && a.user && <div className="small text-secondary">{a.user.age ? `${a.user.age} years` : ''} {a.user.gender || ''}</div>}
                      </div>
                      <div className="text-end">
                        <span className={`badge ${APPOINTMENT_STATUS[a.status].badge}`}>{APPOINTMENT_STATUS[a.status].label}</span>
                        <div className="small mt-1">
                          <span className={`badge ${MODES[a.mode].badge}`}><i className={`bi ${MODES[a.mode].icon} me-1`} aria-hidden="true"></i>{MODES[a.mode].label}</span>
                        </div>
                      </div>
                    </div>
                    <p className="mb-1"><i className="bi bi-clock me-1" aria-hidden="true"></i>
                      {formatDay(a.startAt)}, {formatTime(a.startAt)}–{formatTime(a.endAt)}</p>
                    {a.mode === 'in-person' && a.doctor?.doctorProfile?.clinicAddress && (
                      <p className="small mb-1"><i className="bi bi-geo-alt me-1" aria-hidden="true"></i>{a.doctor.doctorProfile.clinicAddress}</p>
                    )}
                    <p className="small mb-2"><span className="fw-semibold">Reason:</span> {a.reason}</p>
                    {a.status === 'cancelled' && (
                      <p className="small text-secondary mb-2">Cancelled by the {a.cancelledBy}{a.cancelReason ? `: ${a.cancelReason}` : '.'}</p>
                    )}
                    {a.doctorNotes && (
                      <div className="alert alert-info small mb-2">
                        <div className="fw-semibold mb-1"><i className="bi bi-journal-medical me-1" aria-hidden="true"></i>Doctor&apos;s notes and advice</div>
                        <div style={{ whiteSpace: 'pre-wrap' }}>{a.doctorNotes}</div>
                      </div>
                    )}
                    {!isDoctor && a.myRating && <p className="small mb-2">Your rating: <StarRating value={a.myRating} /></p>}

                    <div className="d-flex flex-wrap gap-2">
                      {person && a.status !== 'cancelled' && (
                        <Link to={`/messages/${person._id}`} className="btn btn-sm btn-outline-primary">
                          <i className="bi bi-chat-dots me-1" aria-hidden="true"></i>Message
                        </Link>
                      )}
                      {a.mode === 'video' && a.status !== 'cancelled' && (
                        canJoinCall(a) ? (
                          <Link to={`/call/${a._id}`} className="btn btn-sm btn-primary">
                            <i className="bi bi-camera-video me-1" aria-hidden="true"></i>Join video call
                          </Link>
                        ) : future && (
                          <span className="small text-secondary align-self-center">The video call opens 15 minutes before the start.</span>
                        )
                      )}
                      {isDoctor && person && (
                        <Link to={`/doctor/patients/${person._id}`} className="btn btn-sm btn-outline-secondary">
                          <i className="bi bi-folder2-open me-1" aria-hidden="true"></i>Shared records
                        </Link>
                      )}
                      {!isDoctor && a.status === 'booked' && (
                        <Link to="/records" className="btn btn-sm btn-outline-secondary">
                          <i className="bi bi-share me-1" aria-hidden="true"></i>Share records
                        </Link>
                      )}
                      {isDoctor && started && a.status !== 'cancelled' && (
                        <button type="button" className="btn btn-sm btn-success" onClick={() => { setToComplete(a); setNotes(a.doctorNotes || ''); setErrors({}); }}>
                          <i className="bi bi-journal-check me-1" aria-hidden="true"></i>{a.status === 'completed' ? 'Edit notes' : 'Complete and add notes'}
                        </button>
                      )}
                      {!isDoctor && a.status === 'completed' && !a.myRating && a.doctor && (
                        <Link to={`/doctors/${a.doctor._id}`} className="btn btn-sm btn-outline-warning">
                          <i className="bi bi-star me-1" aria-hidden="true"></i>Rate this doctor
                        </Link>
                      )}
                      {a.status === 'booked' && future && (
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => { setToCancel(a); setCancelReason(''); setErrors({}); }}>
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <FormModal show={!!toCancel} title="Cancel appointment" onClose={() => setToCancel(null)}>
        {toCancel && (
          <form onSubmit={confirmCancel} noValidate>
            <div className="modal-body">
              <p>Cancel your appointment with <strong>{otherName(toCancel)}</strong> on {formatDay(toCancel.startAt)} at {formatTime(toCancel.startAt)}?</p>
              <FormInput label="Reason (optional)" name="reason" as="textarea" rows="2" maxLength={300} value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)} error={errors.reason} />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={() => setToCancel(null)} disabled={busy}>Keep appointment</button>
              <button type="submit" className="btn btn-danger" disabled={busy}>Cancel appointment</button>
            </div>
          </form>
        )}
      </FormModal>

      <FormModal show={!!toComplete} title="Consultation notes" onClose={() => setToComplete(null)} size="lg">
        {toComplete && (
          <form onSubmit={confirmComplete} noValidate>
            <div className="modal-body">
              <p className="small text-secondary">
                The patient agreed to receive medical advice when booking. These notes are shared with {otherName(toComplete)} and stored with the appointment.
              </p>
              <FormInput label="Notes and advice" name="doctorNotes" as="textarea" rows="7" maxLength={3000} value={notes}
                onChange={(e) => { setNotes(e.target.value); setErrors({}); }} error={errors.doctorNotes}
                helpText={`${notes.length}/3000`} required />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={() => setToComplete(null)} disabled={busy}>Cancel</button>
              <button type="submit" className="btn btn-success" disabled={busy}>Save notes</button>
            </div>
          </form>
        )}
      </FormModal>
    </div>
  );
}

export default Appointments;
