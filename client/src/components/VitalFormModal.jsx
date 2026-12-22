import { useEffect, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { VITAL_TYPES, SUGAR_CONTEXTS, validateVital, toLocalInput, fromLocalInput } from '../utils/vitals';
import { focusFirstError } from '../utils/validators';
import FormModal from './FormModal';
import FormInput from './FormInput';
import AlertMessage from './AlertMessage';

// Dialog to add or edit one vital sign reading.
// vital = null to add (defaultType preselects the type), or an existing reading to edit.
function VitalFormModal({ show, vital, defaultType, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    if (vital) {
      setForm({
        type: vital.type,
        systolic: vital.systolic ?? '',
        diastolic: vital.diastolic ?? '',
        value: vital.value ?? '',
        context: vital.context || '',
        recordedAt: toLocalInput(vital.recordedAt),
        notes: vital.notes || '',
      });
    } else {
      setForm({ type: defaultType || '', systolic: '', diastolic: '', value: '', context: '', recordedAt: toLocalInput(), notes: '' });
    }
    setErrors({});
    setAlert(null);
  }, [show, vital, defaultType]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const newErrors = validateVital(form);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      focusFirstError(newErrors);
      return;
    }
    const payload = { ...form, recordedAt: fromLocalInput(form.recordedAt) };
    setSaving(true);
    try {
      const res = vital ? await api.put(`/vitals/${vital._id}`, payload) : await api.post('/vitals', payload);
      onSaved(res.data);
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const type = form.type;
  const unit = VITAL_TYPES[type]?.unit;

  return (
    <FormModal show={show} title={vital ? 'Edit reading' : 'Add a reading'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          {alert && <AlertMessage type="danger" message={alert} />}

          <div className="mb-3">
            <label htmlFor="field-type" className="form-label fw-medium">
              What did you measure?<span className="text-danger ms-1" aria-hidden="true">*</span>
            </label>
            <select id="field-type" name="type" className={`form-select ${errors.type ? 'is-invalid' : ''}`} value={form.type || ''}
              onChange={handleChange} aria-describedby={errors.type ? 'field-type-error' : undefined}>
              <option value="">Select a vital sign</option>
              {Object.entries(VITAL_TYPES).map(([key, t]) => (
                <option key={key} value={key}>{t.label} ({t.unit})</option>
              ))}
            </select>
            {errors.type && <div id="field-type-error" className="invalid-feedback">{errors.type}</div>}
          </div>

          {type === 'bloodPressure' && (
            <div className="row">
              <div className="col-6">
                <FormInput label="Systolic (top)" name="systolic" type="number" step="1" value={form.systolic}
                  onChange={handleChange} error={errors.systolic} helpText="mmHg, e.g. 120" required />
              </div>
              <div className="col-6">
                <FormInput label="Diastolic (bottom)" name="diastolic" type="number" step="1" value={form.diastolic}
                  onChange={handleChange} error={errors.diastolic} helpText="mmHg, e.g. 80" required />
              </div>
            </div>
          )}

          {type && type !== 'bloodPressure' && (
            <FormInput label={`${VITAL_TYPES[type].label} (${unit})`} name="value" type="number"
              step={type === 'heartRate' ? '1' : '0.1'} value={form.value} onChange={handleChange} error={errors.value} required />
          )}

          {type === 'bloodSugar' && (
            <div className="mb-3">
              <label htmlFor="field-context" className="form-label fw-medium">
                When was it measured?<span className="text-danger ms-1" aria-hidden="true">*</span>
              </label>
              <select id="field-context" name="context" className={`form-select ${errors.context ? 'is-invalid' : ''}`}
                value={form.context} onChange={handleChange}>
                <option value="">Select</option>
                {Object.entries(SUGAR_CONTEXTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              {errors.context && <div className="invalid-feedback">{errors.context}</div>}
            </div>
          )}

          <FormInput label="Date and time" name="recordedAt" type="datetime-local" max={toLocalInput()}
            value={form.recordedAt} onChange={handleChange} error={errors.recordedAt} required />

          <FormInput label="Notes (optional)" name="notes" as="textarea" rows="2" maxLength={200} value={form.notes}
            onChange={handleChange} error={errors.notes} placeholder="e.g. measured after a walk" />

          <p className="form-text mb-0">
            <i className="bi bi-info-circle me-1" aria-hidden="true"></i>
            Healthpulse compares your reading with typical healthy ranges and alerts you if it is outside them. It does not diagnose conditions.
          </p>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
            {vital ? 'Save changes' : 'Save reading'}
          </button>
        </div>
      </form>
    </FormModal>
  );
}

export default VitalFormModal;
