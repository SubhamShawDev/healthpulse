import { useEffect, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { VITAL_TYPES, REMINDER_INTERVALS, toLocalInput, fromLocalInput } from '../utils/vitals';
import FormModal from './FormModal';
import FormInput from './FormInput';
import AlertMessage from './AlertMessage';

// Dialog to create or edit a measurement reminder
function ReminderFormModal({ show, reminder, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    if (reminder) {
      setForm({ vitalType: reminder.vitalType, intervalHours: String(reminder.intervalHours), startAt: toLocalInput(reminder.nextDueAt), note: reminder.note || '' });
    } else {
      // Default: tomorrow at 08:00
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(8, 0, 0, 0);
      setForm({ vitalType: 'bloodPressure', intervalHours: '24', startAt: toLocalInput(tomorrow), note: '' });
    }
    setErrors({});
    setAlert(null);
  }, [show, reminder]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const newErrors = {};
    if (!form.vitalType) newErrors.vitalType = 'Please choose what to measure.';
    if (!form.intervalHours) newErrors.intervalHours = 'Please choose how often.';
    if (!form.startAt) newErrors.startAt = 'Please choose when the first reminder should go off.';
    if (form.note.length > 100) newErrors.note = 'Note must be 100 characters or fewer.';
    if (Object.keys(newErrors).length > 0) return setErrors(newErrors);

    setSaving(true);
    try {
      const payload = { ...form, intervalHours: Number(form.intervalHours), startAt: fromLocalInput(form.startAt) };
      const res = reminder ? await api.put(`/reminders/${reminder._id}`, payload) : await api.post('/reminders', payload);
      onSaved(res.data.message);
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
    return undefined;
  }

  return (
    <FormModal show={show} title={reminder ? 'Edit reminder' : 'New reminder'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          {alert && <AlertMessage type="danger" message={alert} />}
          <div className="mb-3">
            <label htmlFor="field-vitalType" className="form-label fw-medium">Remind me to measure</label>
            <select id="field-vitalType" name="vitalType" className={`form-select ${errors.vitalType ? 'is-invalid' : ''}`}
              value={form.vitalType || ''} onChange={handleChange}>
              {Object.entries(VITAL_TYPES).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}
            </select>
            {errors.vitalType && <div className="invalid-feedback">{errors.vitalType}</div>}
          </div>
          <div className="mb-3">
            <label htmlFor="field-intervalHours" className="form-label fw-medium">How often</label>
            <select id="field-intervalHours" name="intervalHours" className={`form-select ${errors.intervalHours ? 'is-invalid' : ''}`}
              value={form.intervalHours || ''} onChange={handleChange}>
              {REMINDER_INTERVALS.map((i) => <option key={i.hours} value={i.hours}>{i.label}</option>)}
            </select>
            {errors.intervalHours && <div className="invalid-feedback">{errors.intervalHours}</div>}
          </div>
          <FormInput label="First reminder at" name="startAt" type="datetime-local" value={form.startAt}
            onChange={handleChange} error={errors.startAt} helpText="If this time has passed, the next one in the series is used." required />
          <FormInput label="Note (optional)" name="note" maxLength={100} value={form.note} onChange={handleChange}
            error={errors.note} placeholder="e.g. Before breakfast, sitting down" />
          <p className="form-text mb-0">Reminders appear under the bell icon while you use Healthpulse.</p>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
            {reminder ? 'Save changes' : 'Create reminder'}
          </button>
        </div>
      </form>
    </FormModal>
  );
}

export default ReminderFormModal;
