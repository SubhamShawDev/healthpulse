import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import StarRating from '../components/StarRating';
import { formatDay, formatTime } from '../utils/care';
import { SPECIALIZATIONS } from '../utils/validators';

// Directory of approved doctors (only approved doctors are "compatible" and bookable)
function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [applied, setApplied] = useState({ search: '', specialization: '' });
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/doctors', { params: applied });
      setDoctors(res.data.doctors);
    } catch (error) {
      setAlert(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [applied]);

  useEffect(() => {
    load();
  }, [load]);

  function handleSearch(e) {
    e.preventDefault();
    setApplied({ search: search.trim(), specialization });
  }

  return (
    <div>
      <h1 className="h3 fw-bold mb-1">Find a doctor</h1>
      <p className="text-secondary">
        All doctors listed here have been verified by the Healthpulse admin. Choose a doctor to see their open time slots and book a consultation.
      </p>

      <div className="card hp-card mb-4">
        <div className="card-body">
          <form className="row g-2 align-items-end" onSubmit={handleSearch} role="search">
            <div className="col-md-6">
              <label htmlFor="doctor-search" className="form-label small mb-1">Search by name, speciality or city</label>
              <input id="doctor-search" type="search" className="form-control" value={search} maxLength={50}
                onChange={(e) => setSearch(e.target.value)} placeholder="e.g. Cardiologist or Pune" />
            </div>
            <div className="col-md-4">
              <label htmlFor="doctor-spec" className="form-label small mb-1">Speciality</label>
              <select id="doctor-spec" className="form-select" value={specialization} onChange={(e) => setSpecialization(e.target.value)}>
                <option value="">All specialities</option>
                {SPECIALIZATIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="col-md-2 d-grid">
              <button type="submit" className="btn btn-primary"><i className="bi bi-search me-1" aria-hidden="true"></i>Search</button>
            </div>
          </form>
        </div>
      </div>

      {alert && <AlertMessage type="danger" message={alert} onClose={() => setAlert(null)} />}

      {loading ? (
        <LoadingSpinner />
      ) : doctors.length === 0 ? (
        <div className="card hp-card"><EmptyState icon="bi-person-badge" title="No doctors found" text="Try a different search, or check again later." /></div>
      ) : (
        <div className="row g-3">
          {doctors.map((d) => (
            <div className="col-md-6 col-xl-4" key={d._id}>
              <div className="card hp-card h-100">
                <div className="card-body d-flex flex-column">
                  <div className="d-flex gap-3 align-items-center mb-2">
                    <span className="hp-feature-icon flex-shrink-0"><i className="bi bi-person-badge" aria-hidden="true"></i></span>
                    <div>
                      <h2 className="h6 fw-bold mb-0">Dr. {d.name}</h2>
                      <div className="small text-secondary">{d.doctorProfile.specialization} · {d.doctorProfile.qualification}</div>
                    </div>
                  </div>
                  <div className="small mb-1">
                    <StarRating value={d.rating.average} />{' '}
                    {d.rating.count > 0 ? `${d.rating.average} (${d.rating.count} review${d.rating.count > 1 ? 's' : ''})` : 'No reviews yet'}
                  </div>
                  <div className="small text-secondary mb-1"><i className="bi bi-briefcase me-1" aria-hidden="true"></i>{d.doctorProfile.experienceYears} years of experience</div>
                  <div className="small text-secondary mb-2"><i className="bi bi-geo-alt me-1" aria-hidden="true"></i>{d.doctorProfile.clinicAddress}</div>
                  <div className="small mb-3">
                    {d.openSlots > 0 ? (
                      <span className="text-success"><i className="bi bi-calendar-check me-1" aria-hidden="true"></i>
                        {d.openSlots} open slot(s) · next {formatDay(d.nextSlot)} {formatTime(d.nextSlot)}</span>
                    ) : (
                      <span className="text-secondary"><i className="bi bi-calendar-x me-1" aria-hidden="true"></i>No open slots right now</span>
                    )}
                  </div>
                  <Link to={`/doctors/${d._id}`} className="btn btn-outline-primary mt-auto">View profile and book</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Doctors;
