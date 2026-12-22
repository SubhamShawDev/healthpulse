import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import FormInput from '../components/FormInput';
import ConfirmModal from '../components/ConfirmModal';
import MonthCalendar from '../components/MonthCalendar';
import { MODES, formatDay, formatTime, dayKey } from '../utils/care';
import { todayString } from '../utils/format';

const SLOT_LENGTHS = [15, 20, 30, 45, 60];

// Doctors open time slots here. Users can only book the slots shown as "Open".
function DoctorSlots() {
  const { user } = useAuth();
  const approved = user.doctorProfile?.approvalStatus === 'approved';

  const [form, setForm] = useState({ date: todayString(), from: '09:00', to: '12:00', slotMinutes: '30', mode: 'video' });
  const [errors, setErrors] = useState({});
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState('');
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    if (!approved) return setLoading(false);
    try {
      const res = await api.get('/slots/mine');
      setSlots(res.data.slots);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
    return undefined;
  }, [approved]);

  useEffect(() => {
    load();
  }, [load]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  // How many slots the current form would create (preview for the doctor)
  const preview = useMemo(() => {
    if (!form.date || !form.from || !form.to) return 0;
    const start = new Date(`${form.date}T${form.from}`);
    const end = new Date(`${form.date}T${form.to}`);
    const minutes = (end - start) / 60000;
    return minutes > 0 ? Math.floor(minutes / Number(form.slotMinutes)) : 0;
  }, [form]);

  async function handleSubmit(e) {
    e.preventDefault();
    const newErrors = {};
    if (!form.date) newErrors.date = 'Please choose a date.';
    else if (form.date < todayString()) newErrors.date = 'The date cannot be in the past.';
    if (!form.from) newErrors.from = 'Please choose a start time.';
    if (!form.to) newErrors.to = 'Please choose an end time.';
    else if (form.from && form.to <= form.from) newErrors.to = 'The end time must be after the start time.';
    if (!newErrors.date && !newErrors.from && new Date(`${form.date}T${form.from}`) <= new Date()) {
      newErrors.from = 'The start time has already passed.';
    }
    if (!newErrors.to && !newErrors.from && preview === 0) newErrors.to = `The period is shorter than one ${form.slotMinutes}-minute slot.`;
    if (Object.keys(newErrors).length > 0) return setErrors(newErrors);

    setSaving(true);
    try {
      const res = await api.post('/slots', {
        startAt: new Date(`${form.date}T${form.from}`).toISOString(),
        endAt: new Date(`${form.date}T${form.to}`).toISOString(),
        slotMinutes: Number(form.slotMinutes),
        mode: form.mode,
      });
      setAlert({ type: 'success', message: res.data.message });
      load();
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      // Server checks use startAt / endAt - show them on the time fields
      setErrors({ ...fieldErrors, from: fieldErrors.startAt, to: fieldErrors.endAt });
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
    return undefined;
  }

  async function confirmDelete() {
    try {
      const res = await api.delete(`/slots/${toDelete._id}`);
      setAlert({ type: 'success', message: res.data.message });
      setToDelete(null);
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
      setToDelete(null);
    }
  }

  const counts = {};
  slots.forEach((s) => {
    const key = dayKey(s.startAt);
    counts[key] = (counts[key] || 0) + 1;
  });
  const visible = selectedDay ? slots.filter((s) => dayKey(s.startAt) === selectedDay) : slots;
  const byDay = {};
  visible.forEach((s) => {
    const key = dayKey(s.startAt);
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(s);
  });

  if (!approved) {
    return (
      <div className="alert alert-warning" role="status">
        Your account is waiting for admin approval. You can open time slots once an administrator has approved your doctor profile.
      </div>
    );
  }

  return (
    <div>
      <h1 className="h3 fw-bold mb-1">My time slots</h1>
      <p className="text-secondary">Open the times when patients can book you. Choose whether each batch is a chat, video call or in-person visit.</p>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card hp-card mb-4">
            <div className="card-body">
              <h2 className="h5 fw-semibold mb-3">Open new slots</h2>
              <form onSubmit={handleSubmit} noValidate>
                <FormInput label="Date" name="date" type="date" min={todayString()} value={form.date} onChange={handleChange} error={errors.date} required />
                <div className="row">
                  <div className="col-6"><FormInput label="From" name="from" type="time" value={form.from} onChange={handleChange} error={errors.from} required /></div>
                  <div className="col-6"><FormInput label="To" name="to" type="time" value={form.to} onChange={handleChange} error={errors.to} required /></div>
                </div>
                <FormInput label="Length of each slot" name="slotMinutes" value={form.slotMinutes} onChange={handleChange} error={errors.slotMinutes}
                  options={SLOT_LENGTHS.map((m) => ({ value: String(m), label: `${m} minutes` }))} required />
                <FormInput label="Consultation type" name="mode" value={form.mode} onChange={handleChange} error={errors.mode}
                  options={Object.entries(MODES).map(([k, m]) => ({ value: k, label: m.label }))} required />
                <p className="small text-secondary">This creates <strong>{preview}</strong> slot(s).</p>
                <button type="submit" className="btn btn-primary w-100" disabled={saving}>
                  {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}Open slots
                </button>
              </form>
            </div>
          </div>
          <div className="card hp-card">
            <div className="card-body">
              <MonthCalendar month={month} onMonthChange={setMonth} counts={counts} selected={selectedDay}
                onSelect={(key) => setSelectedDay(selectedDay === key ? '' : key)} label="slots" />
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card hp-card">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h5 fw-semibold mb-0">{selectedDay ? `Slots on ${formatDay(`${selectedDay}T12:00`)}` : 'Upcoming slots (next 60 days)'}</h2>
                <Link to="/appointments" className="btn btn-sm btn-outline-primary">Booked appointments</Link>
              </div>
              {loading ? <LoadingSpinner /> : Object.keys(byDay).length === 0 ? (
                <p className="text-secondary mb-0">No slots yet. Use the form to open your first slots.</p>
              ) : (
                Object.entries(byDay).map(([key, daySlots]) => (
                  <div key={key} className="mb-3">
                    <h3 className="h6 fw-semibold">{formatDay(daySlots[0].startAt)}</h3>
                    <div className="d-flex flex-wrap gap-2">
                      {daySlots.map((s) => (
                        <div key={s._id} className={`border rounded px-2 py-1 small d-flex align-items-center gap-2 ${s.status === 'booked' ? 'bg-light' : ''}`}>
                          <i className={`bi ${MODES[s.mode].icon}`} aria-hidden="true"></i>
                          {formatTime(s.startAt)}–{formatTime(s.endAt)}
                          <span className={`badge ${s.status === 'booked' ? 'bg-primary' : 'bg-success'}`}>{s.status === 'booked' ? 'Booked' : 'Open'}</span>
                          {s.status === 'available' && (
                            <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => setToDelete(s)}
                              aria-label={`Remove slot at ${formatTime(s.startAt)} on ${formatDay(s.startAt)}`}>
                              <i className="bi bi-x-circle" aria-hidden="true"></i>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal show={!!toDelete} title="Remove slot"
        message={toDelete ? `Remove the open slot on ${formatDay(toDelete.startAt)} at ${formatTime(toDelete.startAt)}? Patients will no longer be able to book it.` : ''}
        confirmText="Remove" confirmVariant="danger" onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  );
}

export default DoctorSlots;
