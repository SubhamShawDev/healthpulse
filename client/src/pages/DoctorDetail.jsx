import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import FormModal from '../components/FormModal';
import FormInput from '../components/FormInput';
import StarRating from '../components/StarRating';
import { MODES, formatDay, formatTime, dayKey } from '../utils/care';
import { formatDate } from '../utils/format';

// Doctor profile with open slots, booking, and reviews
function DoctorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [modeFilter, setModeFilter] = useState('');

  const [slot, setSlot] = useState(null); // slot being booked
  const [reason, setReason] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [review, setReview] = useState({ appointmentId: '', rating: 0, comment: '' });
  const [reviewErrors, setReviewErrors] = useState({});

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/doctors/${id}`);
      setData(res.data);
      if (res.data.reviewableAppointments.length > 0) {
        setReview((r) => ({ ...r, appointmentId: r.appointmentId || res.data.reviewableAppointments[0]._id }));
      }
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  function openBooking(s) {
    setSlot(s);
    setReason('');
    setConsent(false);
    setErrors({});
  }

  async function book(e) {
    e.preventDefault();
    const newErrors = {};
    if (reason.trim().length < 5) newErrors.reason = 'Please describe the reason for the consultation (at least 5 characters).';
    if (!consent) newErrors.adviceConsent = 'Please confirm that you agree to receive medical advice from this doctor.';
    if (Object.keys(newErrors).length > 0) return setErrors(newErrors);
    setSaving(true);
    try {
      const res = await api.post('/appointments', { slotId: slot._id, reason: reason.trim(), adviceConsent: consent });
      navigate('/appointments', { state: { message: res.data.message } });
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
      setSlot(null);
      load(); // the slot may have been taken - refresh the list
    } finally {
      setSaving(false);
    }
    return undefined;
  }

  async function submitReview(e) {
    e.preventDefault();
    const newErrors = {};
    if (!review.rating) newErrors.rating = 'Please choose a rating from 1 to 5 stars.';
    if (review.comment.length > 500) newErrors.comment = 'Your review must be 500 characters or fewer.';
    if (Object.keys(newErrors).length > 0) return setReviewErrors(newErrors);
    try {
      const res = await api.post(`/doctors/${id}/reviews`, review);
      setAlert({ type: 'success', message: res.data.message });
      setReview({ appointmentId: '', rating: 0, comment: '' });
      setReviewErrors({});
      load();
    } catch (error) {
      setReviewErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
    return undefined;
  }

  if (loading) return <LoadingSpinner />;
  if (!data) {
    return (
      <div>
        {alert && <AlertMessage type={alert.type} message={alert.message} />}
        <Link to="/doctors">Back to the doctor directory</Link>
      </div>
    );
  }

  const { doctor, slots, reviews, reviewableAppointments } = data;
  const visibleSlots = modeFilter ? slots.filter((s) => s.mode === modeFilter) : slots;
  // Group slots by day
  const byDay = {};
  visibleSlots.forEach((s) => {
    const key = dayKey(s.startAt);
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(s);
  });

  return (
    <div>
      <Link to="/doctors" className="d-inline-block mb-3"><i className="bi bi-arrow-left me-1" aria-hidden="true"></i>All doctors</Link>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card hp-card mb-4">
            <div className="card-body">
              <h1 className="h4 fw-bold mb-1">Dr. {doctor.name}</h1>
              <p className="text-secondary mb-2">{doctor.doctorProfile.specialization}</p>
              <p className="mb-2"><StarRating value={doctor.rating.average} />{' '}
                {doctor.rating.count > 0 ? `${doctor.rating.average} / 5 (${doctor.rating.count})` : 'No reviews yet'}</p>
              <dl className="small mb-0">
                <dt>Qualification</dt><dd>{doctor.doctorProfile.qualification}</dd>
                <dt>Experience</dt><dd>{doctor.doctorProfile.experienceYears} years</dd>
                <dt>Clinic address</dt><dd>{doctor.doctorProfile.clinicAddress}</dd>
                {doctor.doctorProfile.about && (<><dt>About</dt><dd className="mb-0">{doctor.doctorProfile.about}</dd></>)}
              </dl>
            </div>
          </div>

          <div className="card hp-card">
            <div className="card-body small">
              <h2 className="h6 fw-semibold"><i className="bi bi-info-circle me-1" aria-hidden="true"></i>How booking works</h2>
              <ol className="ps-3 mb-0">
                <li>Choose an open time slot. The doctor has chosen whether it is a chat, video call or in-person visit.</li>
                <li>Describe why you want the consultation and agree to receive medical advice.</li>
                <li>Your appointment is confirmed immediately and the doctor is notified.</li>
                <li>Optionally share your records and documents from <Link to="/records">My records</Link> so the doctor can review them beforehand.</li>
                <li>Join from <Link to="/appointments">My appointments</Link> at the booked time. You can cancel any time before it starts.</li>
              </ol>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card hp-card mb-4">
            <div className="card-body">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h2 className="h5 fw-semibold mb-0">Open time slots</h2>
                <div>
                  <label htmlFor="mode-filter" className="visually-hidden">Consultation type</label>
                  <select id="mode-filter" className="form-select form-select-sm" value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
                    <option value="">All consultation types</option>
                    {Object.entries(MODES).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
                  </select>
                </div>
              </div>
              {Object.keys(byDay).length === 0 ? (
                <p className="text-secondary mb-0">This doctor has no open slots right now. Please check again later.</p>
              ) : (
                Object.entries(byDay).map(([key, daySlots]) => (
                  <div key={key} className="mb-3">
                    <h3 className="h6 fw-semibold">{formatDay(daySlots[0].startAt)}</h3>
                    <div className="d-flex flex-wrap gap-2">
                      {daySlots.map((s) => (
                        <button key={s._id} type="button" className="btn btn-outline-primary btn-sm" onClick={() => openBooking(s)}
                          aria-label={`Book ${MODES[s.mode].label} on ${formatDay(s.startAt)} at ${formatTime(s.startAt)}`}>
                          <i className={`bi ${MODES[s.mode].icon} me-1`} aria-hidden="true"></i>
                          {formatTime(s.startAt)}–{formatTime(s.endAt)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card hp-card">
            <div className="card-body">
              <h2 className="h5 fw-semibold mb-3">Reviews</h2>
              {reviewableAppointments.length > 0 && (
                <form className="border rounded p-3 mb-4 bg-light" onSubmit={submitReview} noValidate>
                  <h3 className="h6 fw-semibold">Rate your consultation</h3>
                  {reviewableAppointments.length > 1 && (
                    <FormInput label="Appointment" name="appointmentId" value={review.appointmentId}
                      onChange={(e) => setReview({ ...review, appointmentId: e.target.value })}
                      options={reviewableAppointments.map((a) => ({ value: a._id, label: formatDate(a.startAt) }))} />
                  )}
                  <StarRating value={review.rating} onChange={(rating) => setReview({ ...review, rating })} />
                  {reviewErrors.rating && <div className="text-danger small" role="alert">{reviewErrors.rating}</div>}
                  <FormInput label="Your review (optional)" name="comment" as="textarea" rows="2" maxLength={500} value={review.comment}
                    onChange={(e) => setReview({ ...review, comment: e.target.value })} error={reviewErrors.comment} />
                  <button type="submit" className="btn btn-primary btn-sm">Submit review</button>
                </form>
              )}
              {reviews.length === 0 ? (
                <p className="text-secondary mb-0">No reviews yet.</p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {reviews.map((r) => (
                    <li key={r._id} className="border-bottom pb-2 mb-2">
                      <StarRating value={r.rating} /> <span className="fw-semibold ms-1">{r.user?.name || 'Former user'}</span>
                      <span className="small text-secondary ms-2">{formatDate(r.createdAt)}</span>
                      {r.comment && <p className="mb-0 small">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      <FormModal show={!!slot} title="Book appointment" onClose={() => setSlot(null)}>
        {slot && (
          <form onSubmit={book} noValidate>
            <div className="modal-body">
              <div className="alert alert-light border">
                <div className="fw-semibold">Dr. {doctor.name}</div>
                <div>{formatDay(slot.startAt)}, {formatTime(slot.startAt)}–{formatTime(slot.endAt)}</div>
                <div><i className={`bi ${MODES[slot.mode].icon} me-1`} aria-hidden="true"></i>{MODES[slot.mode].label}
                  {slot.mode === 'in-person' && ` at ${doctor.doctorProfile.clinicAddress}`}</div>
              </div>
              <FormInput label="Reason for the consultation" name="reason" as="textarea" rows="3" maxLength={500} value={reason}
                onChange={(e) => { setReason(e.target.value); setErrors({ ...errors, reason: undefined }); }}
                error={errors.reason} helpText={`${reason.length}/500`} required />
              <div className="form-check">
                <input className={`form-check-input ${errors.adviceConsent ? 'is-invalid' : ''}`} type="checkbox" id="field-adviceConsent"
                  checked={consent} onChange={(e) => { setConsent(e.target.checked); setErrors({ ...errors, adviceConsent: undefined }); }}
                  aria-describedby={errors.adviceConsent ? 'consent-error' : undefined} />
                <label className="form-check-label" htmlFor="field-adviceConsent">
                  I agree to receive medical advice from Dr. {doctor.name} for this consultation.
                </label>
                {errors.adviceConsent && <div id="consent-error" className="invalid-feedback">{errors.adviceConsent}</div>}
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={() => setSlot(null)} disabled={saving}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}Confirm booking
              </button>
            </div>
          </form>
        )}
      </FormModal>
    </div>
  );
}

export default DoctorDetail;
