import { Fragment, useEffect, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ACTIVITIES, ACTIVITY_TYPES, INTENSITIES, estimateCalories, validateWorkout } from '../utils/fitness';
import { todayString, addDays, toInputDate } from '../utils/format';
import { focusFirstError } from '../utils/validators';
import FormModal from './FormModal';
import FormInput from './FormInput';
import AlertMessage from './AlertMessage';

const EMPTY = { activityType: '', date: '', durationMinutes: '', distanceKm: '', intensity: 'Moderate', notes: '' };

// Dialog for logging a new workout or editing an existing one.
// workout = null  -> "Log workout";  workout = {...} -> "Edit workout"
function WorkoutFormModal({ show, workout, onClose, onSaved }) {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [saving, setSaving] = useState(false);

  // Fill the form whenever the dialog opens
  useEffect(() => {
    if (!show) return;
    if (workout) {
      setForm({
        activityType: workout.activityType,
        date: toInputDate(workout.date),
        durationMinutes: String(workout.durationMinutes),
        distanceKm: workout.distanceKm === null ? '' : String(workout.distanceKm),
        intensity: workout.intensity,
        notes: workout.notes || '',
      });
    } else {
      setForm({ ...EMPTY, date: todayString() });
    }
    setErrors({});
    setAlert(null);
  }, [show, workout]);

  const usesDistance = ACTIVITIES[form.activityType]?.usesDistance;
  const calories = estimateCalories(form.activityType, form.intensity, form.durationMinutes, user?.weight);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert(null);

    const newErrors = validateWorkout(form);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      focusFirstError(newErrors);
      return;
    }

    const payload = { ...form, distanceKm: usesDistance ? form.distanceKm : '' };
    setSaving(true);
    try {
      const res = workout ? await api.put(`/workouts/${workout._id}`, payload) : await api.post('/workouts', payload);
      onSaved(res.data.message);
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      setErrors(fieldErrors);
      setAlert(getErrorMessage(error));
      focusFirstError(fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal show={show} title={workout ? 'Edit workout' : 'Log a workout'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          {alert && <AlertMessage type="danger" message={alert} />}

          <div className="row">
            <div className="col-md-6">
              <FormInput
                label="Activity type"
                name="activityType"
                options={ACTIVITY_TYPES}
                placeholder="Select activity"
                value={form.activityType}
                onChange={handleChange}
                error={errors.activityType}
                required
              />
            </div>
            <div className="col-md-6">
              <FormInput
                label="Date"
                name="date"
                type="date"
                min={addDays(todayString(), -365)}
                max={todayString()}
                value={form.date}
                onChange={handleChange}
                error={errors.date}
                required
              />
            </div>
            <div className="col-md-6">
              <FormInput
                label="Duration (minutes)"
                name="durationMinutes"
                type="number"
                min="1"
                max="1440"
                step="1"
                value={form.durationMinutes}
                onChange={handleChange}
                error={errors.durationMinutes}
                helpText="Between 1 and 1440 minutes (24 hours)."
                required
              />
            </div>
            <div className="col-md-6">
              {usesDistance ? (
                <FormInput
                  label="Distance (km)"
                  name="distanceKm"
                  type="number"
                  min="0.01"
                  max="300"
                  step="0.01"
                  value={form.distanceKm}
                  onChange={handleChange}
                  error={errors.distanceKm}
                  required
                />
              ) : (
                <div className="mb-3">
                  <span className="form-label fw-medium d-block">Distance</span>
                  <p className="form-text mt-2">
                    {form.activityType ? `Distance is not recorded for ${form.activityType.toLowerCase()}.` : 'Choose an activity first.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          <fieldset className="mb-3">
            <legend className="form-label fw-medium fs-6">
              Intensity<span className="text-danger ms-1" aria-hidden="true">*</span>
            </legend>
            <div className="btn-group w-100" role="group">
              {INTENSITIES.map((level) => (
                <Fragment key={level}>
                  <input
                    type="radio"
                    className="btn-check"
                    name="intensity"
                    id={`intensity-${level}`}
                    value={level}
                    checked={form.intensity === level}
                    onChange={handleChange}
                  />
                  <label className="btn btn-outline-primary" htmlFor={`intensity-${level}`}>
                    {level}
                  </label>
                </Fragment>
              ))}
            </div>
            {errors.intensity && <div className="text-danger small mt-1">{errors.intensity}</div>}
          </fieldset>

          <FormInput
            label="Notes (optional)"
            name="notes"
            as="textarea"
            rows="2"
            maxLength={200}
            value={form.notes}
            onChange={handleChange}
            error={errors.notes}
            helpText={`${form.notes.length}/200 characters. Notes are private and never shown to friends.`}
          />

          <div className="alert alert-light border d-flex align-items-center mb-0" aria-live="polite">
            <i className="bi bi-fire text-danger me-2 fs-5" aria-hidden="true"></i>
            {calories !== null ? (
              <span>
                Estimated calories burned: <strong>{calories} kcal</strong>
                <span className="text-secondary small d-block">Based on your weight of {user?.weight} kg and the activity's MET value.</span>
              </span>
            ) : (
              <span className="text-secondary">Choose an activity, duration and intensity to see the calories burned.</span>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
            {workout ? 'Save changes' : 'Log workout'}
          </button>
        </div>
      </form>
    </FormModal>
  );
}

export default WorkoutFormModal;
