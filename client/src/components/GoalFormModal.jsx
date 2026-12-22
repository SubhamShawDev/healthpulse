import { useEffect, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { ACTIVITY_TYPES, validateGoal } from '../utils/fitness';
import { todayString, addDays, toInputDate } from '../utils/format';
import { focusFirstError } from '../utils/validators';
import FormModal from './FormModal';
import FormInput from './FormInput';
import AlertMessage from './AlertMessage';

// Dialog for creating or editing a workout goal
function GoalFormModal({ show, goal, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [saving, setSaving] = useState(false);
  const originalStart = goal ? toInputDate(goal.startDate) : null;

  useEffect(() => {
    if (!show) return;
    if (goal) {
      setForm({
        title: goal.title,
        activityType: goal.activityType,
        targetType: goal.targetType,
        targetValue: String(goal.targetValue),
        startDate: toInputDate(goal.startDate),
        endDate: toInputDate(goal.endDate),
      });
    } else {
      const today = todayString();
      setForm({ title: '', activityType: 'Any', targetType: 'distance', targetValue: '', startDate: today, endDate: addDays(today, 6) });
    }
    setErrors({});
    setAlert(null);
  }, [show, goal]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const newErrors = validateGoal(form, originalStart);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      focusFirstError(newErrors);
      return;
    }
    setSaving(true);
    try {
      const res = goal ? await api.put(`/goals/${goal._id}`, form) : await api.post('/goals', form);
      onSaved(res.data.message);
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const unit = form.targetType === 'distance' ? 'km' : 'minutes';

  return (
    <FormModal show={show} title={goal ? 'Edit goal' : 'New goal'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          {alert && <AlertMessage type="danger" message={alert} />}

          <FormInput
            label="Title (optional)"
            name="title"
            placeholder="e.g. Marathon training"
            maxLength={60}
            value={form.title}
            onChange={handleChange}
            error={errors.title}
            helpText="Leave empty and we will name it for you."
          />

          <div className="row">
            <div className="col-md-6">
              <FormInput
                label="Activity"
                name="activityType"
                options={['Any', ...ACTIVITY_TYPES]}
                value={form.activityType}
                onChange={handleChange}
                error={errors.activityType}
                required
              />
            </div>
            <div className="col-md-6">
              <fieldset className="mb-3">
                <legend className="form-label fw-medium fs-6">
                  Target type<span className="text-danger ms-1" aria-hidden="true">*</span>
                </legend>
                <div className="btn-group w-100" role="group">
                  <input type="radio" className="btn-check" name="targetType" id="target-distance" value="distance"
                    checked={form.targetType === 'distance'} onChange={handleChange} />
                  <label className="btn btn-outline-primary" htmlFor="target-distance">Distance</label>
                  <input type="radio" className="btn-check" name="targetType" id="target-duration" value="duration"
                    checked={form.targetType === 'duration'} onChange={handleChange} />
                  <label className="btn btn-outline-primary" htmlFor="target-duration">Time</label>
                </div>
                {errors.targetType && <div className="text-danger small mt-1">{errors.targetType}</div>}
              </fieldset>
            </div>
          </div>

          <FormInput
            label={`Target (${unit})`}
            name="targetValue"
            type="number"
            min={form.targetType === 'distance' ? 1 : 10}
            step={form.targetType === 'distance' ? '0.1' : '1'}
            value={form.targetValue}
            onChange={handleChange}
            error={errors.targetValue}
            helpText={form.targetType === 'distance' ? 'Between 1 and 5000 km.' : 'Between 10 and 30000 minutes.'}
            required
          />

          <div className="row">
            <div className="col-md-6">
              <FormInput
                label="Start date"
                name="startDate"
                type="date"
                min={originalStart && originalStart < todayString() ? originalStart : todayString()}
                value={form.startDate}
                onChange={handleChange}
                error={errors.startDate}
                required
              />
            </div>
            <div className="col-md-6">
              <FormInput
                label="End date"
                name="endDate"
                type="date"
                min={form.startDate || todayString()}
                value={form.endDate}
                onChange={handleChange}
                error={errors.endDate}
                required
              />
            </div>
          </div>
          <p className="form-text mb-0">
            Progress is counted automatically from the workouts you log between these dates.
          </p>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
            {goal ? 'Save changes' : 'Create goal'}
          </button>
        </div>
      </form>
    </FormModal>
  );
}

export default GoalFormModal;
